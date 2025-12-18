#!/usr/bin/env python3
"""
Comprehensive Backend API Testing for Stock and Forex Portfolio Tracking App
Tests all endpoints with realistic Turkish stock market and forex data
"""

import requests
import json
from datetime import datetime, timedelta
import time
import sys

# Backend URL from frontend/.env
BASE_URL = "https://stockwatchpro.preview.emergentagent.com/api"

class BackendTester:
    def __init__(self):
        self.session = requests.Session()
        self.session.headers.update({
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        })
        self.test_results = []
        self.created_stock_transactions = []
        self.created_forex_transactions = []
    
    def log_test(self, test_name, success, message="", response_data=None):
        """Log test results"""
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} {test_name}: {message}")
        self.test_results.append({
            'test': test_name,
            'success': success,
            'message': message,
            'response_data': response_data
        })
    
    def test_stock_transaction_add(self):
        """Test adding stock transactions"""
        print("\n=== Testing Stock Transaction APIs ===")
        
        # Test data with real BIST stocks
        test_transactions = [
            {
                "symbol": "THYAO",
                "quantity": 100,
                "price": 185.50,
                "transaction_type": "buy",
                "date": "2024-01-15T10:30:00Z"
            },
            {
                "symbol": "GARAN",
                "quantity": 50,
                "price": 95.75,
                "transaction_type": "buy",
                "date": "2024-01-16T14:20:00Z"
            },
            {
                "symbol": "AKBNK",
                "quantity": 200,
                "price": 42.30,
                "transaction_type": "buy",
                "date": "2024-01-17T11:45:00Z"
            }
        ]
        
        for i, transaction in enumerate(test_transactions):
            try:
                response = self.session.post(f"{BASE_URL}/stocks/transaction", json=transaction)
                if response.status_code == 200:
                    data = response.json()
                    if data.get('success'):
                        transaction_id = data['transaction']['_id']
                        self.created_stock_transactions.append(transaction_id)
                        self.log_test(f"Add Stock Transaction {i+1} ({transaction['symbol']})", True, 
                                    f"Added {transaction['quantity']} shares at {transaction['price']} TL")
                    else:
                        self.log_test(f"Add Stock Transaction {i+1}", False, f"API returned success=false: {data}")
                else:
                    self.log_test(f"Add Stock Transaction {i+1}", False, 
                                f"HTTP {response.status_code}: {response.text}")
            except Exception as e:
                self.log_test(f"Add Stock Transaction {i+1}", False, f"Exception: {str(e)}")
    
    def test_stock_transactions_list(self):
        """Test listing stock transactions"""
        try:
            response = self.session.get(f"{BASE_URL}/stocks/transactions")
            if response.status_code == 200:
                data = response.json()
                if data.get('success'):
                    transactions = data.get('transactions', [])
                    self.log_test("List Stock Transactions", True, 
                                f"Retrieved {len(transactions)} transactions")
                else:
                    self.log_test("List Stock Transactions", False, f"API returned success=false: {data}")
            else:
                self.log_test("List Stock Transactions", False, 
                            f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("List Stock Transactions", False, f"Exception: {str(e)}")
    
    def test_stock_portfolio(self):
        """Test stock portfolio calculation with real-time prices"""
        try:
            response = self.session.get(f"{BASE_URL}/stocks/portfolio")
            if response.status_code == 200:
                data = response.json()
                if data.get('success'):
                    portfolio = data.get('portfolio', [])
                    summary = data.get('summary', {})
                    
                    # Check if portfolio has positions
                    if portfolio:
                        total_value = summary.get('total_value', 0)
                        total_cost = summary.get('total_cost', 0)
                        profit_loss = summary.get('total_profit_loss', 0)
                        
                        self.log_test("Stock Portfolio Calculation", True, 
                                    f"Portfolio: {len(portfolio)} positions, Total Value: {total_value:.2f} TL, P/L: {profit_loss:.2f} TL")
                        
                        # Check if current prices are fetched
                        prices_fetched = all(pos.get('current_price', 0) > 0 for pos in portfolio)
                        self.log_test("Yahoo Finance Price Integration", prices_fetched, 
                                    "Current prices fetched from Yahoo Finance" if prices_fetched else "Some current prices are 0")
                    else:
                        self.log_test("Stock Portfolio Calculation", True, "Empty portfolio (no positions)")
                else:
                    self.log_test("Stock Portfolio Calculation", False, f"API returned success=false: {data}")
            else:
                self.log_test("Stock Portfolio Calculation", False, 
                            f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Stock Portfolio Calculation", False, f"Exception: {str(e)}")
    
    def test_stock_search(self):
        """Test stock search functionality"""
        search_queries = ["THY", "GARAN", "BANK"]
        
        for query in search_queries:
            try:
                response = self.session.get(f"{BASE_URL}/stocks/search/{query}")
                if response.status_code == 200:
                    data = response.json()
                    if data.get('success'):
                        stocks = data.get('stocks', [])
                        self.log_test(f"Stock Search '{query}'", True, 
                                    f"Found {len(stocks)} matching stocks")
                    else:
                        self.log_test(f"Stock Search '{query}'", False, f"API returned success=false: {data}")
                else:
                    self.log_test(f"Stock Search '{query}'", False, 
                                f"HTTP {response.status_code}: {response.text}")
            except Exception as e:
                self.log_test(f"Stock Search '{query}'", False, f"Exception: {str(e)}")
    
    def test_forex_transaction_add(self):
        """Test adding forex transactions"""
        print("\n=== Testing Forex Transaction APIs ===")
        
        # Test data with major currencies
        test_transactions = [
            {
                "currency": "USD",
                "amount": 1000,
                "rate": 32.15,
                "transaction_type": "buy",
                "date": "2024-01-15T10:30:00Z"
            },
            {
                "currency": "EUR",
                "amount": 500,
                "rate": 35.20,
                "transaction_type": "buy",
                "date": "2024-01-16T14:20:00Z"
            },
            {
                "currency": "GBP",
                "amount": 300,
                "rate": 40.85,
                "transaction_type": "buy",
                "date": "2024-01-17T11:45:00Z"
            }
        ]
        
        for i, transaction in enumerate(test_transactions):
            try:
                response = self.session.post(f"{BASE_URL}/forex/transaction", json=transaction)
                if response.status_code == 200:
                    data = response.json()
                    if data.get('success'):
                        transaction_id = data['transaction']['_id']
                        self.created_forex_transactions.append(transaction_id)
                        self.log_test(f"Add Forex Transaction {i+1} ({transaction['currency']})", True, 
                                    f"Added {transaction['amount']} {transaction['currency']} at {transaction['rate']} TL")
                    else:
                        self.log_test(f"Add Forex Transaction {i+1}", False, f"API returned success=false: {data}")
                else:
                    self.log_test(f"Add Forex Transaction {i+1}", False, 
                                f"HTTP {response.status_code}: {response.text}")
            except Exception as e:
                self.log_test(f"Add Forex Transaction {i+1}", False, f"Exception: {str(e)}")
    
    def test_forex_transactions_list(self):
        """Test listing forex transactions"""
        try:
            response = self.session.get(f"{BASE_URL}/forex/transactions")
            if response.status_code == 200:
                data = response.json()
                if data.get('success'):
                    transactions = data.get('transactions', [])
                    self.log_test("List Forex Transactions", True, 
                                f"Retrieved {len(transactions)} transactions")
                else:
                    self.log_test("List Forex Transactions", False, f"API returned success=false: {data}")
            else:
                self.log_test("List Forex Transactions", False, 
                            f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("List Forex Transactions", False, f"Exception: {str(e)}")
    
    def test_forex_portfolio(self):
        """Test forex portfolio calculation with real-time rates"""
        try:
            response = self.session.get(f"{BASE_URL}/forex/portfolio")
            if response.status_code == 200:
                data = response.json()
                if data.get('success'):
                    portfolio = data.get('portfolio', [])
                    summary = data.get('summary', {})
                    
                    if portfolio:
                        total_value = summary.get('total_value', 0)
                        total_cost = summary.get('total_cost', 0)
                        profit_loss = summary.get('total_profit_loss', 0)
                        
                        self.log_test("Forex Portfolio Calculation", True, 
                                    f"Portfolio: {len(portfolio)} positions, Total Value: {total_value:.2f} TL, P/L: {profit_loss:.2f} TL")
                        
                        # Check if current rates are fetched
                        rates_fetched = all(pos.get('current_rate', 0) > 0 for pos in portfolio)
                        self.log_test("TCMB/ExchangeRate-API Integration", rates_fetched, 
                                    "Current rates fetched successfully" if rates_fetched else "Some current rates are 0")
                    else:
                        self.log_test("Forex Portfolio Calculation", True, "Empty portfolio (no positions)")
                else:
                    self.log_test("Forex Portfolio Calculation", False, f"API returned success=false: {data}")
            else:
                self.log_test("Forex Portfolio Calculation", False, 
                            f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Forex Portfolio Calculation", False, f"Exception: {str(e)}")
    
    def test_forex_rates(self):
        """Test current forex rates endpoint"""
        try:
            response = self.session.get(f"{BASE_URL}/forex/rates")
            if response.status_code == 200:
                data = response.json()
                if data.get('success'):
                    rates = data.get('rates', {})
                    expected_currencies = ['USD', 'EUR', 'GBP']
                    found_currencies = [curr for curr in expected_currencies if curr in rates and rates[curr] > 0]
                    
                    self.log_test("Current Forex Rates", len(found_currencies) > 0, 
                                f"Retrieved rates for {len(rates)} currencies, including: {', '.join(found_currencies)}")
                else:
                    self.log_test("Current Forex Rates", False, f"API returned success=false: {data}")
            else:
                self.log_test("Current Forex Rates", False, 
                            f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Current Forex Rates", False, f"Exception: {str(e)}")
    
    def test_reports_overall(self):
        """Test overall portfolio report"""
        print("\n=== Testing Report APIs ===")
        
        try:
            response = self.session.get(f"{BASE_URL}/reports/overall")
            if response.status_code == 200:
                data = response.json()
                if data.get('success'):
                    overall = data.get('overall', {})
                    stocks = data.get('stocks', {})
                    forex = data.get('forex', {})
                    
                    total_investment = overall.get('total_investment', 0)
                    total_value = overall.get('total_value', 0)
                    total_profit_loss = overall.get('total_profit_loss', 0)
                    
                    self.log_test("Overall Portfolio Report", True, 
                                f"Combined report - Investment: {total_investment:.2f} TL, Value: {total_value:.2f} TL, P/L: {total_profit_loss:.2f} TL")
                else:
                    self.log_test("Overall Portfolio Report", False, f"API returned success=false: {data}")
            else:
                self.log_test("Overall Portfolio Report", False, 
                            f"HTTP {response.status_code}: {response.text}")
        except Exception as e:
            self.log_test("Overall Portfolio Report", False, f"Exception: {str(e)}")
    
    def test_portfolio_history(self):
        """Test portfolio history for different periods"""
        periods = ["1d", "1w", "1m", "1y"]
        
        for period in periods:
            try:
                response = self.session.get(f"{BASE_URL}/reports/history?period={period}")
                if response.status_code == 200:
                    data = response.json()
                    if data.get('success'):
                        history_data = data.get('data', [])
                        returned_period = data.get('period', '')
                        
                        self.log_test(f"Portfolio History ({period})", True, 
                                    f"Retrieved {len(history_data)} data points for period {returned_period}")
                    else:
                        self.log_test(f"Portfolio History ({period})", False, f"API returned success=false: {data}")
                else:
                    self.log_test(f"Portfolio History ({period})", False, 
                                f"HTTP {response.status_code}: {response.text}")
            except Exception as e:
                self.log_test(f"Portfolio History ({period})", False, f"Exception: {str(e)}")
    
    def test_delete_transactions(self):
        """Test deleting transactions"""
        print("\n=== Testing Delete Operations ===")
        
        # Delete one stock transaction if we have any
        if self.created_stock_transactions:
            transaction_id = self.created_stock_transactions[0]
            try:
                response = self.session.delete(f"{BASE_URL}/stocks/transaction/{transaction_id}")
                if response.status_code == 200:
                    data = response.json()
                    if data.get('success'):
                        self.log_test("Delete Stock Transaction", True, f"Deleted transaction {transaction_id}")
                    else:
                        self.log_test("Delete Stock Transaction", False, f"API returned success=false: {data}")
                else:
                    self.log_test("Delete Stock Transaction", False, 
                                f"HTTP {response.status_code}: {response.text}")
            except Exception as e:
                self.log_test("Delete Stock Transaction", False, f"Exception: {str(e)}")
        
        # Delete one forex transaction if we have any
        if self.created_forex_transactions:
            transaction_id = self.created_forex_transactions[0]
            try:
                response = self.session.delete(f"{BASE_URL}/forex/transaction/{transaction_id}")
                if response.status_code == 200:
                    data = response.json()
                    if data.get('success'):
                        self.log_test("Delete Forex Transaction", True, f"Deleted transaction {transaction_id}")
                    else:
                        self.log_test("Delete Forex Transaction", False, f"API returned success=false: {data}")
                else:
                    self.log_test("Delete Forex Transaction", False, 
                                f"HTTP {response.status_code}: {response.text}")
            except Exception as e:
                self.log_test("Delete Forex Transaction", False, f"Exception: {str(e)}")
    
    def test_average_cost_calculation(self):
        """Test average cost calculation with multiple buys of same stock"""
        print("\n=== Testing Average Cost Calculation ===")
        
        # Add multiple transactions for same stock
        transactions = [
            {
                "symbol": "ISCTR",
                "quantity": 100,
                "price": 15.50,
                "transaction_type": "buy"
            },
            {
                "symbol": "ISCTR", 
                "quantity": 50,
                "price": 16.20,
                "transaction_type": "buy"
            }
        ]
        
        added_ids = []
        for transaction in transactions:
            try:
                response = self.session.post(f"{BASE_URL}/stocks/transaction", json=transaction)
                if response.status_code == 200:
                    data = response.json()
                    if data.get('success'):
                        added_ids.append(data['transaction']['_id'])
            except:
                pass
        
        # Check portfolio to verify average cost calculation
        try:
            response = self.session.get(f"{BASE_URL}/stocks/portfolio")
            if response.status_code == 200:
                data = response.json()
                if data.get('success'):
                    portfolio = data.get('portfolio', [])
                    isctr_position = next((p for p in portfolio if p['symbol'] == 'ISCTR'), None)
                    
                    if isctr_position:
                        expected_avg = (100 * 15.50 + 50 * 16.20) / 150  # 15.73
                        actual_avg = isctr_position.get('avg_price', 0)
                        
                        if abs(actual_avg - expected_avg) < 0.01:
                            self.log_test("Average Cost Calculation", True, 
                                        f"Correct average price: {actual_avg:.2f} TL (expected: {expected_avg:.2f})")
                        else:
                            self.log_test("Average Cost Calculation", False, 
                                        f"Incorrect average price: {actual_avg:.2f} TL (expected: {expected_avg:.2f})")
                    else:
                        self.log_test("Average Cost Calculation", False, "ISCTR position not found in portfolio")
        except Exception as e:
            self.log_test("Average Cost Calculation", False, f"Exception: {str(e)}")
        
        # Clean up
        for transaction_id in added_ids:
            try:
                self.session.delete(f"{BASE_URL}/stocks/transaction/{transaction_id}")
            except:
                pass
    
    def run_all_tests(self):
        """Run all backend API tests"""
        print("🚀 Starting Comprehensive Backend API Testing")
        print(f"📡 Testing against: {BASE_URL}")
        print("=" * 60)
        
        # Test stock APIs
        self.test_stock_transaction_add()
        self.test_stock_transactions_list()
        self.test_stock_portfolio()
        self.test_stock_search()
        
        # Test forex APIs
        self.test_forex_transaction_add()
        self.test_forex_transactions_list()
        self.test_forex_portfolio()
        self.test_forex_rates()
        
        # Test report APIs
        self.test_reports_overall()
        self.test_portfolio_history()
        
        # Test delete operations
        self.test_delete_transactions()
        
        # Test advanced scenarios
        self.test_average_cost_calculation()
        
        # Print summary
        self.print_summary()
    
    def print_summary(self):
        """Print test summary"""
        print("\n" + "=" * 60)
        print("📊 TEST SUMMARY")
        print("=" * 60)
        
        passed = sum(1 for result in self.test_results if result['success'])
        failed = len(self.test_results) - passed
        
        print(f"✅ Passed: {passed}")
        print(f"❌ Failed: {failed}")
        print(f"📈 Success Rate: {(passed/len(self.test_results)*100):.1f}%")
        
        if failed > 0:
            print("\n🔍 FAILED TESTS:")
            for result in self.test_results:
                if not result['success']:
                    print(f"   ❌ {result['test']}: {result['message']}")
        
        print("\n" + "=" * 60)
        return failed == 0

if __name__ == "__main__":
    tester = BackendTester()
    success = tester.run_all_tests()
    sys.exit(0 if success else 1)