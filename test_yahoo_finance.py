#!/usr/bin/env python3
"""
Test Yahoo Finance integration for BIST stocks
"""

import yfinance as yf
import requests

def test_yahoo_symbols():
    """Test different BIST symbols"""
    symbols = ["THYAO.IS", "GARAN.IS", "AKBNK.IS", "ISCTR.IS", "VAKBN.IS"]
    
    print("Testing Yahoo Finance BIST symbols:")
    print("=" * 50)
    
    for symbol in symbols:
        print(f"\nTesting {symbol}:")
        try:
            ticker = yf.Ticker(symbol)
            
            # Try to get recent history
            hist = ticker.history(period='5d')
            if not hist.empty:
                latest_price = hist['Close'].iloc[-1]
                print(f"  ✅ History available - Latest price: {latest_price:.2f}")
            else:
                print(f"  ❌ No history data")
            
            # Try to get info
            try:
                info = ticker.info
                current_price = info.get('currentPrice') or info.get('regularMarketPrice')
                if current_price:
                    print(f"  ✅ Info available - Current price: {current_price:.2f}")
                else:
                    print(f"  ❌ No current price in info")
            except Exception as e:
                print(f"  ❌ Info error: {str(e)}")
                
        except Exception as e:
            print(f"  ❌ Error: {str(e)}")

def test_alternative_symbols():
    """Test alternative symbol formats"""
    print("\n\nTesting alternative formats:")
    print("=" * 50)
    
    alternatives = [
        "THYAO",  # Without .IS
        "THYAO.TR",  # .TR suffix
        "BIST:THYAO",  # BIST prefix
    ]
    
    for symbol in alternatives:
        print(f"\nTesting {symbol}:")
        try:
            ticker = yf.Ticker(symbol)
            hist = ticker.history(period='1d')
            if not hist.empty:
                print(f"  ✅ Works - Latest price: {hist['Close'].iloc[-1]:.2f}")
            else:
                print(f"  ❌ No data")
        except Exception as e:
            print(f"  ❌ Error: {str(e)}")

if __name__ == "__main__":
    test_yahoo_symbols()
    test_alternative_symbols()