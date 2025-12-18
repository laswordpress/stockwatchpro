#!/usr/bin/env python3
"""
Comprehensive Backend API Testing for Stock and Forex Portfolio App
Tests all endpoints with realistic data and validates responses
"""

import requests
import json
import time
from datetime import datetime
from typing import Dict, List, Any

# Backend URL from frontend/.env
BACKEND_URL = "https://stockwatchpro.preview.emergentagent.com/api"

class BackendTester:
    def __init__(self):
        self.test_results = []
        self.session = requests.Session()
        self.session.headers.update({
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        })
    
    def log_test(self, test_name: str, success: bool, details: str, response_time: float = 0):
        """Log test result"""
        result = {
            'test': test_name,
            'success': success,
            'details': details,
            'response_time': response_time,
            'timestamp': datetime.now().isoformat()
        }
        self.test_results.append(result)
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} {test_name}: {details} ({response_time:.2f}s)")
    
    def test_stock_transaction_api(self):
        """Test Stock Transaction API - POST /api/stocks/transaction"""
        print("\n=== Testing Stock Transaction API ===")
        
        # Test adding THYAO stock transaction
        test_data = {
            "symbol": "THYAO",
            "quantity": 100,
            "price": 85.50,
            "transaction_type": "buy"
        }
        
        try:
            start_time = time.time()
            response = self.session.post(f"{BACKEND_URL}/stocks/transaction", json=test_data)
            response_time = time.time() - start_time
            
            if response.status_code == 200:
                data = response.json()
                if data.get('success') and 'transaction' in data:
                    self.log_test("Stock Transaction - THYAO Buy", True, 
                                f"Added 100 THYAO at 85.50 TL", response_time)
                    return data['transaction']['_id']
                else:
                    self.log_test("Stock Transaction - THYAO Buy", False, 
                                f"Invalid response format: {data}", response_time)
            else:
                self.log_test("Stock Transaction - THYAO Buy", False, 
                            f"HTTP {response.status_code}: {response.text}", response_time)
        except Exception as e:
            self.log_test("Stock Transaction - THYAO Buy", False, f"Exception: {str(e)}")
        
        # Test adding GARAN stock transaction
        test_data = {
            "symbol": "GARAN",
            "quantity": 50,
            "price": 120.75,
            "transaction_type": "buy"
        }
        
        try:
            start_time = time.time()
            response = self.session.post(f"{BACKEND_URL}/stocks/transaction", json=test_data)
            response_time = time.time() - start_time
            
            if response.status_code == 200:
                data = response.json()
                if data.get('success'):
                    self.log_test("Stock Transaction - GARAN Buy", True, 
                                f"Added 50 GARAN at 120.75 TL", response_time)
                else:
                    self.log_test("Stock Transaction - GARAN Buy", False, 
                                f"Invalid response: {data}", response_time)
            else:
                self.log_test("Stock Transaction - GARAN Buy", False, 
                            f"HTTP {response.status_code}: {response.text}", response_time)
        except Exception as e:
            self.log_test("Stock Transaction - GARAN Buy", False, f"Exception: {str(e)}")
        
        # Test adding AKBNK stock transaction
        test_data = {
            "symbol": "AKBNK",
            "quantity": 200,
            "price": 45.20,
            "transaction_type": "buy"
        }
        
        try:
            start_time = time.time()
            response = self.session.post(f"{BACKEND_URL}/stocks/transaction", json=test_data)
            response_time = time.time() - start_time
            
            if response.status_code == 200:
                data = response.json()
                if data.get('success'):
                    self.log_test("Stock Transaction - AKBNK Buy", True, 
                                f"Added 200 AKBNK at 45.20 TL", response_time)
                else:
                    self.log_test("Stock Transaction - AKBNK Buy", False, 
                                f"Invalid response: {data}", response_time)
            else:
                self.log_test("Stock Transaction - AKBNK Buy", False, 
                            f"HTTP {response.status_code}: {response.text}", response_time)
        except Exception as e:
            self.log_test("Stock Transaction - AKBNK Buy", False, f"Exception: {str(e)}")
    
    def test_stock_portfolio_api(self):
        """Test Stock Portfolio API - GET /api/stocks/portfolio"""
        print("\n=== Testing Stock Portfolio API ===")
        
        try:
            start_time = time.time()
            response = self.session.get(f"{BACKEND_URL}/stocks/portfolio")
            response_time = time.time() - start_time
            
            if response.status_code == 200:
                data = response.json()
                if data.get('success') and 'portfolio' in data and 'summary' in data:
                    portfolio = data['portfolio']
                    summary = data['summary']
                    
                    # Check if Yahoo Finance integration is working
                    price_updates_working = any(p.get('current_price', 0) > 0 for p in portfolio)
                    
                    details = f"Portfolio calculated. {len(portfolio)} positions. "
                    details += f"Total value: {summary.get('total_value', 0):.2f} TL. "
                    details += f"Price updates: {'Working' if price_updates_working else 'Failed'}"
                    
                    self.log_test("Stock Portfolio Calculation", True, details, response_time)
                    
                    # Test average cost calculation
                    for position in portfolio:
                        if position.get('total_quantity', 0) > 0 and position.get('total_cost', 0) > 0:
                            expected_avg = position['total_cost'] / position['total_quantity']
                            actual_avg = position.get('avg_price', 0)
                            if abs(expected_avg - actual_avg) < 0.01:
                                self.log_test(f"Average Cost - {position['symbol']}", True, 
                                            f"Correct avg price: {actual_avg:.2f}", 0)
                            else:
                                self.log_test(f"Average Cost - {position['symbol']}", False, 
                                            f"Wrong avg price: {actual_avg:.2f}, expected: {expected_avg:.2f}", 0)
                else:
                    self.log_test("Stock Portfolio Calculation", False, 
                                f"Invalid response format: {data}", response_time)
            else:
                self.log_test("Stock Portfolio Calculation", False, 
                            f"HTTP {response.status_code}: {response.text}", response_time)
        except Exception as e:
            self.log_test("Stock Portfolio Calculation", False, f"Exception: {str(e)}")
    
    def test_stock_search_api(self):
        """Test Stock Search API - GET /api/stocks/search/{query}"""
        print("\n=== Testing Stock Search API ===")
        
        search_queries = ["THY", "GARAN", "AKBANK"]
        
        for query in search_queries:
            try:
                start_time = time.time()
                response = self.session.get(f"{BACKEND_URL}/stocks/search/{query}")
                response_time = time.time() - start_time
                
                if response.status_code == 200:
                    data = response.json()
                    if data.get('success') and 'stocks' in data:
                        stocks = data['stocks']
                        self.log_test(f"Stock Search - {query}", True, 
                                    f"Found {len(stocks)} stocks", response_time)
                    else:
                        self.log_test(f"Stock Search - {query}", False, 
                                    f"Invalid response: {data}", response_time)
                else:
                    self.log_test(f"Stock Search - {query}", False, 
                                f"HTTP {response.status_code}: {response.text}", response_time)
            except Exception as e:
                self.log_test(f"Stock Search - {query}", False, f"Exception: {str(e)}")
    
    def test_forex_transaction_api(self):
        """Test Forex Transaction API - POST /api/forex/transaction"""
        print("\n=== Testing Forex Transaction API ===")
        
        # Test USD transaction
        test_data = {
            "currency": "USD",
            "amount": 1000,
            "rate": 32.50,
            "transaction_type": "buy"
        }
        
        try:
            start_time = time.time()
            response = self.session.post(f"{BACKEND_URL}/forex/transaction", json=test_data)
            response_time = time.time() - start_time
            
            if response.status_code == 200:
                data = response.json()
                if data.get('success'):
                    self.log_test("Forex Transaction - USD Buy", True, 
                                f"Added 1000 USD at 32.50 TL", response_time)
                else:
                    self.log_test("Forex Transaction - USD Buy", False, 
                                f"Invalid response: {data}", response_time)
            else:
                self.log_test("Forex Transaction - USD Buy", False, 
                            f"HTTP {response.status_code}: {response.text}", response_time)
        except Exception as e:
            self.log_test("Forex Transaction - USD Buy", False, f"Exception: {str(e)}")
        
        # Test EUR transaction
        test_data = {
            "currency": "EUR",
            "amount": 500,
            "rate": 35.20,
            "transaction_type": "buy"
        }
        
        try:
            start_time = time.time()
            response = self.session.post(f"{BACKEND_URL}/forex/transaction", json=test_data)
            response_time = time.time() - start_time
            
            if response.status_code == 200:
                data = response.json()
                if data.get('success'):
                    self.log_test("Forex Transaction - EUR Buy", True, 
                                f"Added 500 EUR at 35.20 TL", response_time)
                else:
                    self.log_test("Forex Transaction - EUR Buy", False, 
                                f"Invalid response: {data}", response_time)
            else:
                self.log_test("Forex Transaction - EUR Buy", False, 
                            f"HTTP {response.status_code}: {response.text}", response_time)
        except Exception as e:
            self.log_test("Forex Transaction - EUR Buy", False, f"Exception: {str(e)}")
        
        # Test GBP transaction
        test_data = {
            "currency": "GBP",
            "amount": 300,
            "rate": 40.80,
            "transaction_type": "buy"
        }
        
        try:
            start_time = time.time()
            response = self.session.post(f"{BACKEND_URL}/forex/transaction", json=test_data)
            response_time = time.time() - start_time
            
            if response.status_code == 200:
                data = response.json()
                if data.get('success'):
                    self.log_test("Forex Transaction - GBP Buy", True, 
                                f"Added 300 GBP at 40.80 TL", response_time)
                else:
                    self.log_test("Forex Transaction - GBP Buy", False, 
                                f"Invalid response: {data}", response_time)
            else:
                self.log_test("Forex Transaction - GBP Buy", False, 
                            f"HTTP {response.status_code}: {response.text}", response_time)
        except Exception as e:
            self.log_test("Forex Transaction - GBP Buy", False, f"Exception: {str(e)}")
    
    def test_forex_portfolio_api(self):
        """Test Forex Portfolio API - GET /api/forex/portfolio"""
        print("\n=== Testing Forex Portfolio API ===")
        
        try:
            start_time = time.time()
            response = self.session.get(f"{BACKEND_URL}/forex/portfolio")
            response_time = time.time() - start_time
            
            if response.status_code == 200:
                data = response.json()
                if data.get('success') and 'portfolio' in data and 'summary' in data:
                    portfolio = data['portfolio']
                    summary = data['summary']
                    
                    # Check if rate updates are working
                    rate_updates_working = any(p.get('current_rate', 0) > 0 for p in portfolio)
                    
                    details = f"Forex portfolio calculated. {len(portfolio)} positions. "
                    details += f"Total value: {summary.get('total_value', 0):.2f} TL. "
                    details += f"Rate updates: {'Working' if rate_updates_working else 'Failed'}"
                    
                    self.log_test("Forex Portfolio Calculation", True, details, response_time)
                else:
                    self.log_test("Forex Portfolio Calculation", False, 
                                f"Invalid response format: {data}", response_time)
            else:
                self.log_test("Forex Portfolio Calculation", False, 
                            f"HTTP {response.status_code}: {response.text}", response_time)
        except Exception as e:
            self.log_test("Forex Portfolio Calculation", False, f"Exception: {str(e)}")
    
    def test_forex_rates_api(self):
        """Test Forex Rates API - GET /api/forex/rates"""
        print("\n=== Testing Forex Rates API ===")
        
        try:
            start_time = time.time()
            response = self.session.get(f"{BACKEND_URL}/forex/rates")
            response_time = time.time() - start_time
            
            if response.status_code == 200:
                data = response.json()
                if data.get('success') and 'rates' in data:
                    rates = data['rates']
                    
                    # Check for major currencies
                    major_currencies = ['USD', 'EUR', 'GBP']
                    available_currencies = [curr for curr in major_currencies if curr in rates and rates[curr] > 0]
                    
                    details = f"Retrieved rates for {len(rates)} currencies. "
                    details += f"Major currencies available: {', '.join(available_currencies)}"
                    
                    # Test TCMB + ExchangeRate-API integration
                    integration_working = len(available_currencies) >= 2
                    
                    self.log_test("Forex Rates - TCMB/ExchangeRate-API", integration_working, 
                                details, response_time)
                else:
                    self.log_test("Forex Rates - TCMB/ExchangeRate-API", False, 
                                f"Invalid response: {data}", response_time)
            else:
                self.log_test("Forex Rates - TCMB/ExchangeRate-API", False, 
                            f"HTTP {response.status_code}: {response.text}", response_time)
        except Exception as e:
            self.log_test("Forex Rates - TCMB/ExchangeRate-API", False, f"Exception: {str(e)}")
    
    def test_cash_api(self):
        """Test Cash API - GET/POST /api/cash"""
        print("\n=== Testing Cash API ===")
        
        # Test updating cash
        test_data = {"amount": 50000.0}
        
        try:
            start_time = time.time()
            response = self.session.post(f"{BACKEND_URL}/cash", json=test_data)
            response_time = time.time() - start_time
            
            if response.status_code == 200:
                data = response.json()
                if data.get('success') and data.get('amount') == 50000.0:
                    self.log_test("Cash Update - POST", True, 
                                f"Updated cash to 50,000 TL", response_time)
                else:
                    self.log_test("Cash Update - POST", False, 
                                f"Invalid response: {data}", response_time)
            else:
                self.log_test("Cash Update - POST", False, 
                            f"HTTP {response.status_code}: {response.text}", response_time)
        except Exception as e:
            self.log_test("Cash Update - POST", False, f"Exception: {str(e)}")
        
        # Test getting cash
        try:
            start_time = time.time()
            response = self.session.get(f"{BACKEND_URL}/cash")
            response_time = time.time() - start_time
            
            if response.status_code == 200:
                data = response.json()
                if data.get('success') and 'amount' in data:
                    amount = data['amount']
                    self.log_test("Cash Retrieval - GET", True, 
                                f"Retrieved cash amount: {amount} TL", response_time)
                else:
                    self.log_test("Cash Retrieval - GET", False, 
                                f"Invalid response: {data}", response_time)
            else:
                self.log_test("Cash Retrieval - GET", False, 
                            f"HTTP {response.status_code}: {response.text}", response_time)
        except Exception as e:
            self.log_test("Cash Retrieval - GET", False, f"Exception: {str(e)}")
    
    def test_reports_api(self):
        """Test Reports API - GET /api/reports/overall and /api/reports/history"""
        print("\n=== Testing Reports API ===")
        
        # Test overall report
        try:
            start_time = time.time()
            response = self.session.get(f"{BACKEND_URL}/reports/overall")
            response_time = time.time() - start_time
            
            if response.status_code == 200:
                data = response.json()
                if data.get('success') and 'overall' in data and 'stocks' in data and 'forex' in data:
                    overall = data['overall']
                    stocks = data['stocks']
                    forex = data['forex']
                    cash = data.get('cash', 0)
                    
                    details = f"Overall report generated. "
                    details += f"Total value: {overall.get('total_value', 0):.2f} TL, "
                    details += f"P/L: {overall.get('total_profit_loss', 0):.2f} TL "
                    details += f"({overall.get('total_profit_loss_percent', 0):.1f}%)"
                    
                    self.log_test("Overall Report", True, details, response_time)
                else:
                    self.log_test("Overall Report", False, 
                                f"Invalid response format: {data}", response_time)
            else:
                self.log_test("Overall Report", False, 
                            f"HTTP {response.status_code}: {response.text}", response_time)
        except Exception as e:
            self.log_test("Overall Report", False, f"Exception: {str(e)}")
        
        # Test history report with different periods
        periods = ["1d", "1w", "1m", "1y"]
        
        for period in periods:
            try:
                start_time = time.time()
                response = self.session.get(f"{BACKEND_URL}/reports/history?period={period}")
                response_time = time.time() - start_time
                
                if response.status_code == 200:
                    data = response.json()
                    if data.get('success') and 'data' in data:
                        data_points = data['data']
                        details = f"History for {period}: {len(data_points)} data points"
                        self.log_test(f"Portfolio History - {period}", True, details, response_time)
                    else:
                        self.log_test(f"Portfolio History - {period}", False, 
                                    f"Invalid response: {data}", response_time)
                else:
                    self.log_test(f"Portfolio History - {period}", False, 
                                f"HTTP {response.status_code}: {response.text}", response_time)
            except Exception as e:
                self.log_test(f"Portfolio History - {period}", False, f"Exception: {str(e)}")
    
    def test_sell_operations(self):
        """Test sell operations for stocks and forex"""
        print("\n=== Testing Sell Operations ===")
        
        # Test stock sell
        test_data = {
            "symbol": "THYAO",
            "quantity": 25,
            "price": 88.00,
            "transaction_type": "sell"
        }
        
        try:
            start_time = time.time()
            response = self.session.post(f"{BACKEND_URL}/stocks/transaction", json=test_data)
            response_time = time.time() - start_time
            
            if response.status_code == 200:
                data = response.json()
                if data.get('success'):
                    self.log_test("Stock Sell Operation", True, 
                                f"Sold 25 THYAO at 88.00 TL", response_time)
                else:
                    self.log_test("Stock Sell Operation", False, 
                                f"Invalid response: {data}", response_time)
            else:
                self.log_test("Stock Sell Operation", False, 
                            f"HTTP {response.status_code}: {response.text}", response_time)
        except Exception as e:
            self.log_test("Stock Sell Operation", False, f"Exception: {str(e)}")
        
        # Test forex sell
        test_data = {
            "currency": "USD",
            "amount": 200,
            "rate": 33.00,
            "transaction_type": "sell"
        }
        
        try:
            start_time = time.time()
            response = self.session.post(f"{BACKEND_URL}/forex/transaction", json=test_data)
            response_time = time.time() - start_time
            
            if response.status_code == 200:
                data = response.json()
                if data.get('success'):
                    self.log_test("Forex Sell Operation", True, 
                                f"Sold 200 USD at 33.00 TL", response_time)
                else:
                    self.log_test("Forex Sell Operation", False, 
                                f"Invalid response: {data}", response_time)
            else:
                self.log_test("Forex Sell Operation", False, 
                            f"HTTP {response.status_code}: {response.text}", response_time)
        except Exception as e:
            self.log_test("Forex Sell Operation", False, f"Exception: {str(e)}")
    
    def run_all_tests(self):
        """Run comprehensive backend API tests"""
        print("🚀 Starting Comprehensive Backend API Testing")
        print(f"Backend URL: {BACKEND_URL}")
        print("=" * 60)
        
        # Test all APIs in logical order
        self.test_stock_transaction_api()
        self.test_stock_portfolio_api()
        self.test_stock_search_api()
        
        self.test_forex_transaction_api()
        self.test_forex_portfolio_api()
        self.test_forex_rates_api()
        
        self.test_cash_api()
        self.test_reports_api()
        self.test_sell_operations()
        
        # Calculate summary
        total_tests = len(self.test_results)
        passed_tests = sum(1 for t in self.test_results if t['success'])
        failed_tests = total_tests - passed_tests
        success_rate = (passed_tests / total_tests * 100) if total_tests > 0 else 0
        
        print("\n" + "=" * 60)
        print("📊 TEST SUMMARY")
        print("=" * 60)
        print(f"Total Tests: {total_tests}")
        print(f"Passed: {passed_tests}")
        print(f"Failed: {failed_tests}")
        print(f"Success Rate: {success_rate:.1f}%")
        
        if failed_tests > 0:
            print("\n❌ FAILED TESTS:")
            for test in self.test_results:
                if not test['success']:
                    print(f"  - {test['test']}: {test['details']}")
        
        # Calculate average response time
        response_times = [t['response_time'] for t in self.test_results if t['response_time'] > 0]
        avg_response_time = sum(response_times) / len(response_times) if response_times else 0
        
        print(f"\n⏱️  Average Response Time: {avg_response_time:.2f}s")
        
        return {
            'total_tests': total_tests,
            'passed_tests': passed_tests,
            'failed_tests': failed_tests,
            'success_rate': success_rate,
            'avg_response_time': avg_response_time,
            'failed_test_details': [t for t in self.test_results if not t['success']]
        }

if __name__ == "__main__":
    tester = BackendTester()
    results = tester.run_all_tests()