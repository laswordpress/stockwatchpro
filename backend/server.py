from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from datetime import datetime, timedelta
import pytz
from bson import ObjectId
import yfinance as yf
import aiohttp

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# Timezone setup - Turkey
TURKEY_TZ = pytz.timezone('Europe/Istanbul')

def get_current_time():
    """Get current time in Turkey timezone"""
    return datetime.now(TURKEY_TZ)

def get_utc_from_local(local_time):
    """Convert local time to UTC for database storage"""
    if local_time.tzinfo is None:
        local_time = TURKEY_TZ.localize(local_time)
    return local_time.astimezone(pytz.UTC).replace(tzinfo=None)

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ============ Models ============

class StockTransaction(BaseModel):
    symbol: str  # THY.IS, GARAN.IS
    quantity: float
    price: float
    transaction_type: str  # buy or sell
    date: datetime = Field(default_factory=datetime.utcnow)

class ForexTransaction(BaseModel):
    currency: str  # USD, EUR, GBP, RUB
    amount: float
    rate: float
    transaction_type: str  # buy or sell
    date: datetime = Field(default_factory=datetime.utcnow)

class PeriodQuery(BaseModel):
    period: str = "1d"  # 1d, 1w, 1m, 1y

class CashUpdate(BaseModel):
    amount: float

# ============ Helper Functions ============

def get_bist_symbol(symbol: str) -> str:
    """Convert symbol to BIST format for Yahoo Finance"""
    if not symbol.endswith('.IS'):
        return f"{symbol}.IS"
    return symbol

async def get_tcmb_rates() -> Dict[str, float]:
    """Get exchange rates from TCMB (Turkish Central Bank)"""
    try:
        url = "https://www.tcmb.gov.tr/kurlar/today.xml"
        async with aiohttp.ClientSession() as session:
            async with session.get(url, timeout=aiohttp.ClientTimeout(total=10)) as response:
                if response.status == 200:
                    import xml.etree.ElementTree as ET
                    xml_data = await response.text()
                    root = ET.fromstring(xml_data)
                    
                    rates = {}
                    for currency in root.findall('Currency'):
                        code = currency.get('Kod')
                        forex_selling = currency.find('ForexSelling')
                        if forex_selling is not None and forex_selling.text:
                            rates[code] = float(forex_selling.text)
                    return rates
    except Exception as e:
        logger.error(f"TCMB API error: {e}")
    return {}

async def get_exchangerate_api() -> Dict[str, float]:
    """Get exchange rates from ExchangeRate-API"""
    try:
        url = "https://api.exchangerate-api.com/v4/latest/TRY"
        async with aiohttp.ClientSession() as session:
            async with session.get(url, timeout=aiohttp.ClientTimeout(total=10)) as response:
                if response.status == 200:
                    data = await response.json()
                    # Convert to TRY base (invert rates)
                    rates = {}
                    for currency, rate in data['rates'].items():
                        if rate > 0:
                            rates[currency] = 1 / rate
                    return rates
    except Exception as e:
        logger.error(f"ExchangeRate-API error: {e}")
    return {}

# ============ Stock Endpoints ============

@api_router.post("/stocks/transaction")
async def add_stock_transaction(transaction: StockTransaction):
    """Add a stock transaction"""
    try:
        transaction_dict = transaction.dict()
        result = await db.stock_transactions.insert_one(transaction_dict)
        transaction_dict['_id'] = str(result.inserted_id)
        return {"success": True, "transaction": transaction_dict}
    except Exception as e:
        logger.error(f"Error adding stock transaction: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/stocks/transactions")
async def get_stock_transactions():
    """Get all stock transactions"""
    try:
        transactions = await db.stock_transactions.find().sort("date", -1).to_list(1000)
        for t in transactions:
            t['_id'] = str(t['_id'])
        return {"success": True, "transactions": transactions}
    except Exception as e:
        logger.error(f"Error getting stock transactions: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.delete("/stocks/transaction/{transaction_id}")
async def delete_stock_transaction(transaction_id: str):
    """Delete a stock transaction"""
    try:
        result = await db.stock_transactions.delete_one({"_id": ObjectId(transaction_id)})
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Transaction not found")
        return {"success": True}
    except Exception as e:
        logger.error(f"Error deleting stock transaction: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/stocks/portfolio")
async def get_stock_portfolio():
    """Calculate stock portfolio summary with current prices and profit/loss"""
    try:
        transactions = await db.stock_transactions.find().to_list(1000)
        
        # Group by symbol
        portfolio = {}
        for t in transactions:
            symbol = t['symbol']
            if symbol not in portfolio:
                portfolio[symbol] = {
                    'symbol': symbol,
                    'total_quantity': 0,
                    'total_cost': 0,
                    'avg_price': 0,
                    'current_price': 0,
                    'current_value': 0,
                    'profit_loss': 0,
                    'profit_loss_percent': 0
                }
            
            if t['transaction_type'] == 'buy':
                portfolio[symbol]['total_quantity'] += t['quantity']
                portfolio[symbol]['total_cost'] += t['quantity'] * t['price']
            elif t['transaction_type'] == 'sell':
                portfolio[symbol]['total_quantity'] -= t['quantity']
                portfolio[symbol]['total_cost'] -= t['quantity'] * t['price']
        
        # Calculate average prices and get current prices
        for symbol, data in portfolio.items():
            if data['total_quantity'] > 0:
                data['avg_price'] = data['total_cost'] / data['total_quantity']
                
                # Get current price from Yahoo Finance
                try:
                    bist_symbol = get_bist_symbol(symbol)
                    ticker = yf.Ticker(bist_symbol)
                    # Try to get price from recent history (more reliable)
                    hist = ticker.history(period='1d')
                    current_price = 0
                    if not hist.empty:
                        current_price = hist['Close'].iloc[-1]
                    else:
                        # Fallback to info
                        info = ticker.info
                        current_price = info.get('currentPrice') or info.get('regularMarketPrice') or 0
                    
                    data['current_price'] = current_price
                    data['current_value'] = data['total_quantity'] * current_price
                    data['profit_loss'] = data['current_value'] - data['total_cost']
                    if data['total_cost'] > 0:
                        data['profit_loss_percent'] = (data['profit_loss'] / data['total_cost']) * 100
                except Exception as e:
                    logger.error(f"Error getting price for {symbol}: {e}")
                    data['current_price'] = 0
        
        # Remove empty positions
        portfolio = {k: v for k, v in portfolio.items() if v['total_quantity'] > 0}
        
        # Calculate totals
        total_cost = sum(p['total_cost'] for p in portfolio.values())
        total_value = sum(p['current_value'] for p in portfolio.values())
        total_profit_loss = total_value - total_cost
        total_profit_loss_percent = (total_profit_loss / total_cost * 100) if total_cost > 0 else 0
        
        return {
            "success": True,
            "portfolio": list(portfolio.values()),
            "summary": {
                "total_cost": total_cost,
                "total_value": total_value,
                "total_profit_loss": total_profit_loss,
                "total_profit_loss_percent": total_profit_loss_percent
            }
        }
    except Exception as e:
        logger.error(f"Error calculating portfolio: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/stocks/search/{query}")
async def search_stocks(query: str):
    """Search for BIST stocks"""
    try:
        # Common BIST stocks with correct Yahoo Finance symbols
        bist_stocks = [
            {"symbol": "THYAO", "name": "Türk Hava Yolları"},
            {"symbol": "GARAN", "name": "Garanti BBVA"},
            {"symbol": "AKBNK", "name": "Akbank"},
            {"symbol": "ISCTR", "name": "İş Bankası (C)"},
            {"symbol": "YKBNK", "name": "Yapı Kredi"},
            {"symbol": "VAKBN", "name": "VakıfBank"},
            {"symbol": "HALKB", "name": "Halkbank"},
            {"symbol": "SAHOL", "name": "Sabancı Holding"},
            {"symbol": "KCHOL", "name": "Koç Holding"},
            {"symbol": "TUPRS", "name": "Tüpraş"},
            {"symbol": "PETKM", "name": "Petkim"},
            {"symbol": "EREGL", "name": "Ereğli Demir Çelik"},
            {"symbol": "KRDMD", "name": "Kardemir (D)"},
            {"symbol": "ASELS", "name": "Aselsan"},
            {"symbol": "BIMAS", "name": "BİM"},
            {"symbol": "MGROS", "name": "Migros"},
            {"symbol": "SOKM", "name": "ŞOK Marketler"},
            {"symbol": "CCOLA", "name": "Coca-Cola İçecek"},
            {"symbol": "ULKER", "name": "Ülker"},
            {"symbol": "TCELL", "name": "Turkcell"},
            {"symbol": "TTKOM", "name": "Türk Telekom"},
            {"symbol": "SISE", "name": "Şişe Cam"},
            {"symbol": "VESTL", "name": "Vestel"},
            {"symbol": "ARCLK", "name": "Arçelik"},
            {"symbol": "FROTO", "name": "Ford Otosan"},
            {"symbol": "TOASO", "name": "Tofaş"},
            {"symbol": "PGSUS", "name": "Pegasus"},
            {"symbol": "EKGYO", "name": "Emlak Konut GYO"},
        ]
        
        query_lower = query.lower()
        filtered = [s for s in bist_stocks if query_lower in s['symbol'].lower() or query_lower in s['name'].lower()]
        return {"success": True, "stocks": filtered[:10]}
    except Exception as e:
        logger.error(f"Error searching stocks: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# ============ Forex Endpoints ============

@api_router.post("/forex/transaction")
async def add_forex_transaction(transaction: ForexTransaction):
    """Add a forex transaction"""
    try:
        transaction_dict = transaction.dict()
        result = await db.forex_transactions.insert_one(transaction_dict)
        transaction_dict['_id'] = str(result.inserted_id)
        return {"success": True, "transaction": transaction_dict}
    except Exception as e:
        logger.error(f"Error adding forex transaction: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/forex/transactions")
async def get_forex_transactions():
    """Get all forex transactions"""
    try:
        transactions = await db.forex_transactions.find().sort("date", -1).to_list(1000)
        for t in transactions:
            t['_id'] = str(t['_id'])
        return {"success": True, "transactions": transactions}
    except Exception as e:
        logger.error(f"Error getting forex transactions: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.delete("/forex/transaction/{transaction_id}")
async def delete_forex_transaction(transaction_id: str):
    """Delete a forex transaction"""
    try:
        result = await db.forex_transactions.delete_one({"_id": ObjectId(transaction_id)})
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Transaction not found")
        return {"success": True}
    except Exception as e:
        logger.error(f"Error deleting forex transaction: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/forex/portfolio")
async def get_forex_portfolio():
    """Calculate forex portfolio summary with current rates and profit/loss"""
    try:
        transactions = await db.forex_transactions.find().to_list(1000)
        
        # Get current rates
        tcmb_rates = await get_tcmb_rates()
        exchange_rates = await get_exchangerate_api()
        current_rates = {**exchange_rates, **tcmb_rates}  # TCMB overrides exchange_rates
        
        # Group by currency
        portfolio = {}
        for t in transactions:
            currency = t['currency']
            if currency not in portfolio:
                portfolio[currency] = {
                    'currency': currency,
                    'total_amount': 0,
                    'total_cost': 0,
                    'avg_rate': 0,
                    'current_rate': 0,
                    'current_value': 0,
                    'profit_loss': 0,
                    'profit_loss_percent': 0
                }
            
            if t['transaction_type'] == 'buy':
                portfolio[currency]['total_amount'] += t['amount']
                portfolio[currency]['total_cost'] += t['amount'] * t['rate']
            elif t['transaction_type'] == 'sell':
                portfolio[currency]['total_amount'] -= t['amount']
                portfolio[currency]['total_cost'] -= t['amount'] * t['rate']
        
        # Calculate average rates and current values
        for currency, data in portfolio.items():
            if data['total_amount'] > 0:
                data['avg_rate'] = data['total_cost'] / data['total_amount']
                data['current_rate'] = current_rates.get(currency, 0)
                data['current_value'] = data['total_amount'] * data['current_rate']
                data['profit_loss'] = data['current_value'] - data['total_cost']
                if data['total_cost'] > 0:
                    data['profit_loss_percent'] = (data['profit_loss'] / data['total_cost']) * 100
        
        # Remove empty positions
        portfolio = {k: v for k, v in portfolio.items() if v['total_amount'] > 0}
        
        # Calculate totals
        total_cost = sum(p['total_cost'] for p in portfolio.values())
        total_value = sum(p['current_value'] for p in portfolio.values())
        total_profit_loss = total_value - total_cost
        total_profit_loss_percent = (total_profit_loss / total_cost * 100) if total_cost > 0 else 0
        
        return {
            "success": True,
            "portfolio": list(portfolio.values()),
            "summary": {
                "total_cost": total_cost,
                "total_value": total_value,
                "total_profit_loss": total_profit_loss,
                "total_profit_loss_percent": total_profit_loss_percent
            }
        }
    except Exception as e:
        logger.error(f"Error calculating forex portfolio: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/forex/rates")
async def get_current_rates():
    """Get current forex rates"""
    try:
        tcmb_rates = await get_tcmb_rates()
        exchange_rates = await get_exchangerate_api()
        current_rates = {**exchange_rates, **tcmb_rates}
        
        # Common currencies
        currencies = ['USD', 'EUR', 'GBP', 'RUB', 'JPY', 'CHF', 'CAD', 'AUD', 'CNY', 'SAR']
        result = {}
        for currency in currencies:
            if currency in current_rates:
                result[currency] = current_rates[currency]
        
        return {"success": True, "rates": result}
    except Exception as e:
        logger.error(f"Error getting forex rates: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# ============ Cash Endpoints ============

@api_router.post("/cash")
async def update_cash(cash_update: CashUpdate):
    """Update cash amount"""
    try:
        # Store as a single document with known ID
        result = await db.cash.update_one(
            {"_id": "cash"},
            {"$set": {"amount": cash_update.amount, "updated_at": datetime.utcnow()}},
            upsert=True
        )
        return {"success": True, "amount": cash_update.amount}
    except Exception as e:
        logger.error(f"Error updating cash: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/cash")
async def get_cash():
    """Get current cash amount"""
    try:
        cash_doc = await db.cash.find_one({"_id": "cash"})
        amount = cash_doc.get("amount", 0) if cash_doc else 0
        return {"success": True, "amount": amount}
    except Exception as e:
        logger.error(f"Error getting cash: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# ============ Reports Endpoints ============

@api_router.get("/reports/overall")
async def get_overall_report():
    """Get overall portfolio report"""
    try:
        # Get stock portfolio
        stock_result = await get_stock_portfolio()
        stock_summary = stock_result['summary']
        
        # Get forex portfolio
        forex_result = await get_forex_portfolio()
        forex_summary = forex_result['summary']
        
        # Get cash
        cash_result = await get_cash()
        cash_amount = cash_result['amount']
        
        # Combined totals (including cash)
        total_investment = stock_summary['total_cost'] + forex_summary['total_cost'] + cash_amount
        total_value = stock_summary['total_value'] + forex_summary['total_value'] + cash_amount
        total_profit_loss = total_value - total_investment
        total_profit_loss_percent = (total_profit_loss / total_investment * 100) if total_investment > 0 else 0
        
        return {
            "success": True,
            "overall": {
                "total_investment": total_investment,
                "total_value": total_value,
                "total_profit_loss": total_profit_loss,
                "total_profit_loss_percent": total_profit_loss_percent
            },
            "stocks": stock_summary,
            "forex": forex_summary,
            "cash": cash_amount
        }
    except Exception as e:
        logger.error(f"Error getting overall report: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/reports/history")
async def get_portfolio_history(period: str = "1w"):
    """Get portfolio history for charts (daily, weekly, monthly, yearly)"""
    try:
        # Get current time in Turkey timezone
        now = get_current_time()
        
        # Calculate date range based on period
        if period == "1d":
            # Last 24 hours, hourly intervals
            start_date = now - timedelta(hours=24)
            interval = timedelta(hours=1)
        elif period == "1w":
            # Last 7 days, daily intervals
            start_date = now - timedelta(days=7)
            interval = timedelta(days=1)
        elif period == "1m":
            # Last 30 days, daily intervals
            start_date = now - timedelta(days=30)
            interval = timedelta(days=1)
        elif period == "1y":
            # Last 365 days, weekly intervals
            start_date = now - timedelta(days=365)
            interval = timedelta(days=7)
        else:
            start_date = now - timedelta(days=7)
            interval = timedelta(days=1)
        
        # Convert now to naive datetime for MongoDB comparison
        now_naive = now.replace(tzinfo=None) if now.tzinfo else now
        
        # Get all transactions up to now
        stock_transactions = await db.stock_transactions.find({"date": {"$lte": now_naive}}).sort("date", 1).to_list(1000)
        forex_transactions = await db.forex_transactions.find({"date": {"$lte": now_naive}}).sort("date", 1).to_list(1000)
        
        # Generate data points
        data_points = []
        current_date = start_date.replace(tzinfo=None) if start_date.tzinfo else start_date
        end_date = now_naive
        
        while current_date <= end_date:
            # Calculate portfolio value at this date
            stock_value = 0
            forex_value = 0
            
            # Stock portfolio at this date
            stock_portfolio = {}
            for t in stock_transactions:
                if t['date'] <= current_date:
                    symbol = t['symbol']
                    if symbol not in stock_portfolio:
                        stock_portfolio[symbol] = {'quantity': 0, 'cost': 0}
                    
                    if t['transaction_type'] == 'buy':
                        stock_portfolio[symbol]['quantity'] += t['quantity']
                        stock_portfolio[symbol]['cost'] += t['quantity'] * t['price']
                    elif t['transaction_type'] == 'sell':
                        stock_portfolio[symbol]['quantity'] -= t['quantity']
                        stock_portfolio[symbol]['cost'] -= t['quantity'] * t['price']
            
            for symbol, data in stock_portfolio.items():
                if data['quantity'] > 0:
                    stock_value += data['cost']
            
            # Forex portfolio at this date
            forex_portfolio = {}
            for t in forex_transactions:
                if t['date'] <= current_date:
                    currency = t['currency']
                    if currency not in forex_portfolio:
                        forex_portfolio[currency] = {'amount': 0, 'cost': 0}
                    
                    if t['transaction_type'] == 'buy':
                        forex_portfolio[currency]['amount'] += t['amount']
                        forex_portfolio[currency]['cost'] += t['amount'] * t['rate']
                    elif t['transaction_type'] == 'sell':
                        forex_portfolio[currency]['amount'] -= t['amount']
                        forex_portfolio[currency]['cost'] -= t['amount'] * t['rate']
            
            for currency, data in forex_portfolio.items():
                if data['amount'] > 0:
                    forex_value += data['cost']
            
            total_value = stock_value + forex_value
            
            # Format date for display
            if isinstance(current_date, datetime):
                if current_date.tzinfo is None:
                    display_date = TURKEY_TZ.localize(current_date)
                else:
                    display_date = current_date
            else:
                display_date = current_date
                
            data_points.append({
                "date": display_date.isoformat(),
                "value": total_value,
                "stock_value": stock_value,
                "forex_value": forex_value
            })
            
            current_date += interval
        
        return {"success": True, "data": data_points, "period": period}
    except Exception as e:
        logger.error(f"Error getting portfolio history: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/")
async def root():
    return {"message": "Borsa ve Döviz Takip API"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
