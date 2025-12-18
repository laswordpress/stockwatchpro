import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  Alert,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import axios from 'axios';
import SwipeableScreen from '../../components/SwipeableScreen';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface StockPosition {
  symbol: string;
  total_quantity: number;
  avg_price: number;
  current_price: number;
  current_value: number;
  profit_loss: number;
  profit_loss_percent: number;
}

interface Stock {
  symbol: string;
  name: string;
}

export default function StocksScreen() {
  const [portfolio, setPortfolio] = useState<StockPosition[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Stock[]>([]);
  const [selectedStock, setSelectedStock] = useState<Stock | null>(null);
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState('');
  const [transactionType, setTransactionType] = useState<'buy' | 'sell'>('buy');

  useEffect(() => {
    loadPortfolio();
  }, []);

  const loadPortfolio = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_URL}/api/stocks/portfolio`);
      if (response.data.success) {
        setPortfolio(response.data.portfolio);
        setSummary(response.data.summary);
      }
    } catch (error: any) {
      console.error('Error loading portfolio:', error);
      Alert.alert('Hata', 'Portföy yüklenirken hata oluştu');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadPortfolio();
    setRefreshing(false);
  };

  const searchStocks = async (query: string) => {
    if (query.length < 2) {
      setSearchResults([]);
      return;
    }
    try {
      const response = await axios.get(`${API_URL}/api/stocks/search/${query}`);
      if (response.data.success) {
        setSearchResults(response.data.stocks);
      }
    } catch (error) {
      console.error('Error searching stocks:', error);
    }
  };

  const addTransaction = async () => {
    if (!selectedStock || !quantity || !price) {
      Alert.alert('Uyarı', 'Lütfen tüm alanları doldurun');
      return;
    }

    try {
      setLoading(true);
      const response = await axios.post(`${API_URL}/api/stocks/transaction`, {
        symbol: selectedStock.symbol,
        quantity: parseFloat(quantity),
        price: parseFloat(price),
        transaction_type: transactionType,
      });

      if (response.data.success) {
        Alert.alert('Başarılı', 'İşlem eklendi');
        setModalVisible(false);
        setSelectedStock(null);
        setQuantity('');
        setPrice('');
        setSearchQuery('');
        setSearchResults([]);
        await loadPortfolio();
      }
    } catch (error: any) {
      console.error('Error adding transaction:', error);
      Alert.alert('Hata', 'İşlem eklenirken hata oluştu');
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('tr-TR', {
      style: 'currency',
      currency: 'TRY',
      minimumFractionDigits: 2,
    }).format(value);
  };

  const formatPercent = (value: number) => {
    return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
  };

  return (
    <SwipeableScreen>
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#4CAF50" />
        }
      >
        {/* Summary Card */}
        {summary && (
          <View style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>Toplam Değer</Text>
            <Text style={styles.summaryValue}>{formatCurrency(summary.total_value)}</Text>
            <View style={styles.summaryRow}>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Maliyet</Text>
                <Text style={styles.summaryText}>{formatCurrency(summary.total_cost)}</Text>
              </View>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Kar/Zarar</Text>
                <Text
                  style={[
                    styles.summaryText,
                    { color: summary.total_profit_loss >= 0 ? '#4CAF50' : '#f44336' },
                  ]}
                >
                  {formatCurrency(summary.total_profit_loss)}
                </Text>
                <Text
                  style={[
                    styles.summaryPercent,
                    { color: summary.total_profit_loss >= 0 ? '#4CAF50' : '#f44336' },
                  ]}
                >
                  {formatPercent(summary.total_profit_loss_percent)}
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* Portfolio List */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Hisselerim</Text>
          {loading && portfolio.length === 0 ? (
            <ActivityIndicator size="large" color="#4CAF50" style={styles.loader} />
          ) : portfolio.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="trending-up-outline" size={64} color="#666" />
              <Text style={styles.emptyText}>Henüz hisse eklemediniz</Text>
              <Text style={styles.emptySubtext}>İşlem eklemek için + butonuna tıklayın</Text>
            </View>
          ) : (
            portfolio.map((position, index) => (
              <View key={index} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={{flexDirection: 'row', alignItems: 'center', gap: 12}}>
                    <View style={styles.stockLogo}>
                      <Text style={styles.stockLogoText}>{position.symbol.substring(0, 2)}</Text>
                    </View>
                    <Text style={styles.stockSymbol}>{position.symbol}</Text>
                  </View>
                  <Text
                    style={[
                      styles.profitLoss,
                      { color: position.profit_loss >= 0 ? '#4CAF50' : '#f44336' },
                    ]}
                  >
                    {formatCurrency(position.profit_loss)}
                  </Text>
                </View>
                <View style={styles.cardRow}>
                  <View style={styles.cardItem}>
                    <Text style={styles.cardLabel}>Adet</Text>
                    <Text style={styles.cardValue}>{position.total_quantity}</Text>
                  </View>
                  <View style={styles.cardItem}>
                    <Text style={styles.cardLabel}>Ort. Maliyet</Text>
                    <Text style={styles.cardValue}>{formatCurrency(position.avg_price)}</Text>
                  </View>
                  <View style={styles.cardItem}>
                    <Text style={styles.cardLabel}>Güncel</Text>
                    <Text style={styles.cardValue}>{formatCurrency(position.current_price)}</Text>
                  </View>
                </View>
                <View style={styles.cardFooter}>
                  <Text style={styles.cardLabel}>Toplam Değer</Text>
                  <Text style={styles.cardTotalValue}>{formatCurrency(position.current_value)}</Text>
                </View>
                <View style={styles.cardFooter}>
                  <Text
                    style={[
                      styles.percentBadge,
                      {
                        backgroundColor:
                          position.profit_loss_percent >= 0 ? 'rgba(76, 175, 80, 0.2)' : 'rgba(244, 67, 54, 0.2)',
                        color: position.profit_loss_percent >= 0 ? '#4CAF50' : '#f44336',
                      },
                    ]}
                  >
                    {formatPercent(position.profit_loss_percent)}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* Add Transaction Button */}
      <TouchableOpacity style={styles.fab} onPress={() => setModalVisible(true)}>
        <Ionicons name="add" size={32} color="#fff" />
      </TouchableOpacity>

      {/* Add Transaction Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent={true}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalContainer}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>İşlem Ekle</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={28} color="#fff" />
              </TouchableOpacity>
            </View>

            <ScrollView 
              style={styles.modalBody}
              contentContainerStyle={styles.modalBodyContent}
              showsVerticalScrollIndicator={true}
              bounces={true}
            >
              {/* Transaction Type */}
              <View style={styles.transactionTypeContainer}>
                <TouchableOpacity
                  style={[
                    styles.transactionTypeButton,
                    transactionType === 'buy' && styles.transactionTypeButtonActive,
                  ]}
                  onPress={() => setTransactionType('buy')}
                >
                  <Text
                    style={[
                      styles.transactionTypeText,
                      transactionType === 'buy' && styles.transactionTypeTextActive,
                    ]}
                  >
                    Alış
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.transactionTypeButton,
                    transactionType === 'sell' && styles.transactionTypeButtonActive,
                  ]}
                  onPress={() => setTransactionType('sell')}
                >
                  <Text
                    style={[
                      styles.transactionTypeText,
                      transactionType === 'sell' && styles.transactionTypeTextActive,
                    ]}
                  >
                    Satış
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Stock Search */}
              <Text style={styles.inputLabel}>Hisse Seç</Text>
              {transactionType === 'sell' && portfolio.length > 0 ? (
                /* For sell, show only owned stocks */
                <ScrollView 
                  style={styles.sellListContainer} 
                  nestedScrollEnabled={true}
                  showsVerticalScrollIndicator={true}
                >
                  {portfolio.map((position, index) => (
                    <TouchableOpacity
                      key={index}
                      style={[
                        styles.searchResultItem,
                        selectedStock?.symbol === position.symbol && styles.searchResultItemSelected,
                      ]}
                      onPress={() => {
                        setSelectedStock({ symbol: position.symbol, name: position.symbol });
                        setPrice(position.current_price.toString());
                        setQuantity(position.total_quantity.toString());
                      }}
                    >
                      <View style={styles.stockLogoContainer}>
                        <View style={styles.stockLogo}>
                          <Text style={styles.stockLogoText}>{position.symbol.substring(0, 2)}</Text>
                        </View>
                        <View style={styles.searchResultContent}>
                          <View>
                            <Text style={styles.searchResultSymbol}>{position.symbol}</Text>
                            <Text style={styles.searchResultName}>
                              Elimde: {position.total_quantity} adet
                            </Text>
                          </View>
                          <Text style={styles.searchResultPrice}>
                            {formatCurrency(position.current_price)}
                          </Text>
                        </View>
                      </View>
                      <TouchableOpacity
                        style={styles.sellAllButton}
                        onPress={() => {
                          setSelectedStock({ symbol: position.symbol, name: position.symbol });
                          setPrice(position.current_price.toString());
                          setQuantity(position.total_quantity.toString());
                        }}
                      >
                        <Text style={styles.sellAllButtonText}>Hepsini Sat</Text>
                      </TouchableOpacity>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              ) : (
                /* For buy, show search */
                <>
                  <TextInput
                    style={styles.input}
                    placeholder="Hisse ara (örn: THYAO, GARAN)"
                    placeholderTextColor="#666"
                    value={selectedStock ? `${selectedStock.symbol} - ${selectedStock.name}` : searchQuery}
                    onChangeText={(text) => {
                      if (!selectedStock) {
                        setSearchQuery(text);
                        searchStocks(text);
                      }
                    }}
                    onFocus={() => {
                      if (selectedStock) {
                        setSelectedStock(null);
                        setSearchQuery('');
                      }
                    }}
                  />

                  {/* Search Results */}
                  {searchResults.length > 0 && !selectedStock && (
                    <View style={styles.searchResults}>
                      {searchResults.map((stock, index) => (
                        <TouchableOpacity
                          key={index}
                          style={styles.searchResultItem}
                          onPress={() => {
                            setSelectedStock(stock);
                            setSearchResults([]);
                          }}
                        >
                          <Text style={styles.searchResultSymbol}>{stock.symbol}</Text>
                          <Text style={styles.searchResultName}>{stock.name}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </>
              )}

              {/* Quantity */}
              <Text style={styles.inputLabel}>Adet</Text>
              <TextInput
                style={styles.input}
                placeholder="Örn: 100"
                placeholderTextColor="#666"
                value={quantity}
                onChangeText={setQuantity}
                keyboardType="numeric"
              />

              {/* Price */}
              <Text style={styles.inputLabel}>Fiyat (TL)</Text>
              <TextInput
                style={styles.input}
                placeholder="Örn: 10.50"
                placeholderTextColor="#666"
                value={price}
                onChangeText={setPrice}
                keyboardType="decimal-pad"
              />

              {/* Add Button */}
              <TouchableOpacity style={styles.addButton} onPress={addTransaction} disabled={loading}>
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.addButtonText}>İşlem Ekle</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
      </SafeAreaView>
    </SwipeableScreen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0c0c0c',
  },
  scrollView: {
    flex: 1,
  },
  summaryCard: {
    backgroundColor: '#1a1a1a',
    margin: 16,
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  summaryTitle: {
    color: '#999',
    fontSize: 14,
    marginBottom: 8,
  },
  summaryValue: {
    color: '#fff',
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  summaryItem: {
    flex: 1,
  },
  summaryLabel: {
    color: '#999',
    fontSize: 12,
    marginBottom: 4,
  },
  summaryText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  summaryPercent: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 4,
  },
  section: {
    padding: 16,
  },
  sectionTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  card: {
    backgroundColor: '#1a1a1a',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#333',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  stockSymbol: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  profitLoss: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  cardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  cardItem: {
    flex: 1,
  },
  cardLabel: {
    color: '#999',
    fontSize: 12,
    marginBottom: 4,
  },
  cardValue: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#333',
  },
  cardTotalValue: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  percentBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
    fontSize: 14,
    fontWeight: 'bold',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
  },
  emptyText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
  },
  emptySubtext: {
    color: '#999',
    fontSize: 14,
    marginTop: 8,
  },
  loader: {
    marginTop: 32,
  },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#4CAF50',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1a1a1a',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  modalTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  modalBody: {
    padding: 20,
  },
  modalBodyContent: {
    flexGrow: 1,
    paddingBottom: 40,
  },
  transactionTypeContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  transactionTypeButton: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#2a2a2a',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#333',
  },
  transactionTypeButtonActive: {
    backgroundColor: 'rgba(76, 175, 80, 0.2)',
    borderColor: '#4CAF50',
  },
  transactionTypeText: {
    color: '#999',
    fontSize: 16,
    fontWeight: '600',
  },
  transactionTypeTextActive: {
    color: '#4CAF50',
  },
  inputLabel: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#2a2a2a',
    color: '#fff',
    padding: 16,
    borderRadius: 12,
    fontSize: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  searchResults: {
    backgroundColor: '#2a2a2a',
    borderRadius: 12,
    marginBottom: 16,
    maxHeight: 200,
  },
  searchResultItem: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  searchResultSymbol: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  searchResultName: {
    color: '#999',
    fontSize: 14,
    marginTop: 4,
  },
  searchResultItemSelected: {
    backgroundColor: 'rgba(76, 175, 80, 0.2)',
    borderColor: '#4CAF50',
  },
  searchResultContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
  },
  searchResultPrice: {
    color: '#4CAF50',
    fontSize: 14,
    fontWeight: '600',
  },
  sellListContainer: {
    maxHeight: 300,
    marginBottom: 16,
  },
  stockLogoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  stockLogo: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#4CAF50',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stockLogoText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  sellAllButton: {
    backgroundColor: 'rgba(244, 67, 54, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#f44336',
    marginTop: 8,
  },
  sellAllButtonText: {
    color: '#f44336',
    fontSize: 12,
    fontWeight: '600',
  },
  addButton: {
    backgroundColor: '#4CAF50',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 24,
    marginBottom: 32,
  },
  addButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
