#!/usr/bin/env python3
"""
Debug portfolio calculation to see what's happening with Yahoo Finance
"""

import requests
import json

BASE_URL = "https://stockwatchpro.preview.emergentagent.com/api"

def debug_portfolio():
    """Debug the portfolio calculation"""
    print("Debugging Stock Portfolio...")
    
    try:
        response = requests.get(f"{BASE_URL}/stocks/portfolio")
        if response.status_code == 200:
            data = response.json()
            if data.get('success'):
                portfolio = data.get('portfolio', [])
                print(f"Portfolio positions: {len(portfolio)}")
                
                for position in portfolio:
                    symbol = position.get('symbol', 'Unknown')
                    current_price = position.get('current_price', 0)
                    quantity = position.get('total_quantity', 0)
                    avg_price = position.get('avg_price', 0)
                    
                    print(f"\nSymbol: {symbol}")
                    print(f"  Quantity: {quantity}")
                    print(f"  Avg Price: {avg_price:.2f}")
                    print(f"  Current Price: {current_price:.2f}")
                    print(f"  Price Status: {'✅ OK' if current_price > 0 else '❌ Zero'}")
            else:
                print(f"API Error: {data}")
        else:
            print(f"HTTP Error: {response.status_code} - {response.text}")
    except Exception as e:
        print(f"Exception: {str(e)}")

if __name__ == "__main__":
    debug_portfolio()