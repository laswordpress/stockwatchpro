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

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface ForexPosition {
  currency: string;
  total_amount: number;
  avg_rate: number;
  current_rate: number;
  current_value: number;
  profit_loss: number;
  profit_loss_percent: number;
}

const CURRENCIES = [
  { code: 'USD', name: 'Dolar', flag: '🇺🇸' },
  { code: 'EUR', name: 'Euro', flag: '🇪🇺' },
  { code: 'GBP', name: 'Sterlin', flag: '🇬🇧' },
  { code: 'RUB', name: 'Ruble', flag: '🇷🇺' },
  { code: 'JPY', name: 'Yen', flag: '🇯🇵' },
  { code: 'CHF', name: 'Frank', flag: '🇨🇭' },
  { code: 'CAD', name: 'Kanada Doları', flag: '🇨🇦' },
  { code: 'AUD', name: 'Avustralya Doları', flag: '🇦🇺' },
  { code: 'CNY', name: 'Yuan', flag: '🇨🇳' },
  { code: 'SAR', name: 'Suudi Riyali', flag: '🇸🇦' },
];

export default function ForexScreen() {
  const [portfolio, setPortfolio] = useState<ForexPosition[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [currentRates, setCurrentRates] = useState<any>({});
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedCurrency, setSelectedCurrency] = useState<string>('');
  const [amount, setAmount] = useState('');
  const [rate, setRate] = useState('');
  const [transactionType, setTransactionType] = useState<'buy' | 'sell'>('buy');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      await Promise.all([loadPortfolio(), loadCurrentRates()]);
    } catch (error: any) {
      console.error('Error loading data:', error);
      Alert.alert('Hata', 'Veriler yüklenirken hata oluştu');
    } finally {
      setLoading(false);
    }
  };

  const loadPortfolio = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/forex/portfolio`);
      if (response.data.success) {
        setPortfolio(response.data.portfolio);
        setSummary(response.data.summary);
      }
    } catch (error) {
      console.error('Error loading portfolio:', error);
    }
  };

  const loadCurrentRates = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/forex/rates`);
      if (response.data.success) {
        setCurrentRates(response.data.rates);
      }
    } catch (error) {
      console.error('Error loading rates:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const addTransaction = async () => {
    if (!selectedCurrency || !amount || !rate) {
      Alert.alert('Uyarı', 'Lütfen tüm alanları doldurun');
      return;
    }

    try {
      setLoading(true);
      const response = await axios.post(`${API_URL}/api/forex/transaction`, {
        currency: selectedCurrency,
        amount: parseFloat(amount),
        rate: parseFloat(rate),
        transaction_type: transactionType,
      });

      if (response.data.success) {
        Alert.alert('Başarılı', 'İşlem eklendi');
        setModalVisible(false);
        setSelectedCurrency('');
        setAmount('');
        setRate('');
        await loadData();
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

  const getCurrencyName = (code: string) => {
    return CURRENCIES.find((c) => c.code === code)?.name || code;
  };

  const getCurrencyFlag = (code: string) => {
    return CURRENCIES.find((c) => c.code === code)?.flag || '💱';
  };

  return (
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

        {/* Current Rates */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Güncel Kurlar</Text>
          <View style={styles.ratesGrid}>
            {CURRENCIES.map((currency) => (
              <View key={currency.code} style={styles.rateCard}>
                <Text style={styles.rateFlag}>{currency.flag}</Text>
                <Text style={styles.rateCode}>{currency.code}</Text>
                <Text style={styles.rateName}>{currency.name}</Text>
                <Text style={styles.rateValue}>
                  {currentRates[currency.code] ? formatCurrency(currentRates[currency.code]) : '-'}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Portfolio List */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Döviz Portföyüm</Text>
          {loading && portfolio.length === 0 ? (
            <ActivityIndicator size="large" color="#4CAF50" style={styles.loader} />
          ) : portfolio.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="cash-outline" size={64} color="#666" />
              <Text style={styles.emptyText}>Henüz döviz eklemediniz</Text>
              <Text style={styles.emptySubtext}>İşlem eklemek için + butonuna tıklayın</Text>
            </View>
          ) : (
            portfolio.map((position, index) => (
              <View key={index} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={styles.cardHeaderLeft}>
                    <Text style={styles.currencyFlag}>{getCurrencyFlag(position.currency)}</Text>
                    <View>
                      <Text style={styles.currencyCode}>{position.currency}</Text>
                      <Text style={styles.currencyName}>{getCurrencyName(position.currency)}</Text>
                    </View>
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
                    <Text style={styles.cardLabel}>Miktar</Text>
                    <Text style={styles.cardValue}>{position.total_amount.toFixed(2)}</Text>
                  </View>
                  <View style={styles.cardItem}>
                    <Text style={styles.cardLabel}>Ort. Kur</Text>
                    <Text style={styles.cardValue}>{formatCurrency(position.avg_rate)}</Text>
                  </View>
                  <View style={styles.cardItem}>
                    <Text style={styles.cardLabel}>Güncel Kur</Text>
                    <Text style={styles.cardValue}>{formatCurrency(position.current_rate)}</Text>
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

              {/* Currency Selection */}
              <Text style={styles.inputLabel}>Döviz Seç</Text>
              {transactionType === 'sell' && portfolio.length > 0 ? (
                /* For sell, show only owned currencies */
                <View style={styles.searchResults}>
                  {portfolio.map((position, index) => (
                    <TouchableOpacity
                      key={index}
                      style={[
                        styles.searchResultItem,
                        selectedCurrency === position.currency && styles.searchResultItemSelected,
                      ]}
                      onPress={() => {
                        setSelectedCurrency(position.currency);
                        setRate(position.current_rate.toString());
                        setAmount(position.total_amount.toString());
                      }}
                    >
                      <View style={styles.searchResultContent}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <Text style={{ fontSize: 24 }}>{getCurrencyFlag(position.currency)}</Text>
                          <View>
                            <Text style={styles.searchResultSymbol}>{position.currency}</Text>
                            <Text style={styles.searchResultName}>
                              Elimde: {position.total_amount.toFixed(2)}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.searchResultPrice}>
                          {formatCurrency(position.current_rate)}
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={styles.sellAllButton}
                        onPress={() => {
                          setSelectedCurrency(position.currency);
                          setRate(position.current_rate.toString());
                          setAmount(position.total_amount.toString());
                        }}
                      >
                        <Text style={styles.sellAllButtonText}>Hepsini Sat</Text>
                      </TouchableOpacity>
                    </TouchableOpacity>
                  ))}
                </View>
              ) : (
                <View style={styles.currencyGrid}>
                  {CURRENCIES.map((currency) => (
                    <TouchableOpacity
                      key={currency.code}
                      style={[
                        styles.currencyButton,
                        selectedCurrency === currency.code && styles.currencyButtonActive,
                      ]}
                      onPress={() => {
                        setSelectedCurrency(currency.code);
                        if (currentRates[currency.code]) {
                          setRate(currentRates[currency.code].toString());
                        }
                      }}
                    >
                      <Text style={styles.currencyButtonFlag}>{currency.flag}</Text>
                      <Text
                        style={[
                          styles.currencyButtonText,
                          selectedCurrency === currency.code && styles.currencyButtonTextActive,
                        ]}
                      >
                        {currency.code}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {/* Amount */}
              <Text style={styles.inputLabel}>Miktar</Text>
              <TextInput
                style={styles.input}
                placeholder="Örn: 1000"
                placeholderTextColor="#666"
                value={amount}
                onChangeText={setAmount}
                keyboardType="decimal-pad"
              />

              {/* Rate */}
              <Text style={styles.inputLabel}>Kur (TL)</Text>
              <TextInput
                style={styles.input}
                placeholder="Örn: 34.50"
                placeholderTextColor="#666"
                value={rate}
                onChangeText={setRate}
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
  ratesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  rateCard: {
    backgroundColor: '#1a1a1a',
    padding: 12,
    borderRadius: 12,
    width: '48%',
    borderWidth: 1,
    borderColor: '#333',
  },
  rateFlag: {
    fontSize: 24,
    marginBottom: 8,
  },
  rateCode: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  rateName: {
    color: '#999',
    fontSize: 12,
    marginTop: 2,
    marginBottom: 8,
  },
  rateValue: {
    color: '#4CAF50',
    fontSize: 14,
    fontWeight: '600',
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
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  currencyFlag: {
    fontSize: 32,
  },
  currencyCode: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  currencyName: {
    color: '#999',
    fontSize: 12,
    marginTop: 2,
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
  currencyGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  currencyButton: {
    backgroundColor: '#2a2a2a',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#333',
    flexDirection: 'row',
    gap: 8,
  },
  currencyButtonActive: {
    backgroundColor: 'rgba(76, 175, 80, 0.2)',
    borderColor: '#4CAF50',
  },
  currencyButtonFlag: {
    fontSize: 20,
  },
  currencyButtonText: {
    color: '#999',
    fontSize: 14,
    fontWeight: '600',
  },
  currencyButtonTextActive: {
    color: '#4CAF50',
  },
  searchResultItem: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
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
  searchResultPrice: {
    color: '#4CAF50',
    fontSize: 14,
    fontWeight: '600',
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
