import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LineChart } from 'react-native-gifted-charts';
import axios from 'axios';
import { format, parseISO } from 'date-fns';
import { tr } from 'date-fns/locale';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;
const screenWidth = Dimensions.get('window').width;

type Period = '1d' | '1w' | '1m' | '1y';

interface ChartData {
  date: string;
  value: number;
  stock_value: number;
  forex_value: number;
}

export default function ReportsScreen() {
  const [overallReport, setOverallReport] = useState<any>(null);
  const [chartData, setChartData] = useState<ChartData[]>([]);
  const [selectedPeriod, setSelectedPeriod] = useState<Period>('1w');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [cashAmount, setCashAmount] = useState('');
  const [editingCash, setEditingCash] = useState(false);

  useEffect(() => {
    loadData();
  }, [selectedPeriod]);

  const loadData = async () => {
    try {
      setLoading(true);
      await Promise.all([loadOverallReport(), loadChartData()]);
    } catch (error: any) {
      console.error('Error loading data:', error);
      Alert.alert('Hata', 'Veriler yüklenirken hata oluştu');
    } finally {
      setLoading(false);
    }
  };

  const loadOverallReport = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/reports/overall`);
      if (response.data.success) {
        setOverallReport(response.data);
        if (response.data.cash !== undefined) {
          setCashAmount(response.data.cash.toString());
        }
      }
    } catch (error) {
      console.error('Error loading overall report:', error);
    }
  };

  const updateCash = async () => {
    if (!cashAmount || cashAmount.trim() === '') {
      Alert.alert('Uyarı', 'Lütfen geçerli bir miktar girin');
      return;
    }
    
    const amount = parseFloat(cashAmount);
    if (isNaN(amount) || amount < 0) {
      Alert.alert('Uyarı', 'Lütfen geçerli bir sayı girin');
      return;
    }
    
    try {
      setLoading(true);
      const response = await axios.post(`${API_URL}/api/cash`, {
        amount: amount,
      });
      if (response.data.success) {
        Alert.alert('Başarılı', 'Nakit güncellendi');
        setEditingCash(false);
        await loadData();
      }
    } catch (error: any) {
      console.error('Error updating cash:', error);
      const errorMessage = error.response?.data?.detail || 'Nakit güncellenirken hata oluştu';
      Alert.alert('Hata', errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const loadChartData = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/reports/history?period=${selectedPeriod}`);
      if (response.data.success) {
        setChartData(response.data.data);
      }
    } catch (error) {
      console.error('Error loading chart data:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('tr-TR', {
      style: 'currency',
      currency: 'TRY',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const formatPercent = (value: number) => {
    return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
  };

  const getDateLabel = (dateString: string) => {
    try {
      const date = parseISO(dateString);
      if (selectedPeriod === '1d') {
        return format(date, 'HH:mm', { locale: tr });
      } else if (selectedPeriod === '1w' || selectedPeriod === '1m') {
        return format(date, 'dd MMM', { locale: tr });
      } else {
        return format(date, 'MMM yy', { locale: tr });
      }
    } catch (error) {
      return '';
    }
  };

  const periods = [
    { key: '1w' as Period, label: 'Haftalık' },
    { key: '1m' as Period, label: 'Aylık' },
    { key: '1y' as Period, label: 'Yıllık' },
  ];

  // Prepare chart data
  const lineData = chartData.map((item) => ({
    value: item.value,
    label: getDateLabel(item.date),
  }));

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#4CAF50" />
        }
      >
        {loading && !overallReport ? (
          <ActivityIndicator size="large" color="#4CAF50" style={styles.loader} />
        ) : (
          <>
            {/* Overall Summary */}
            {overallReport && (
              <View style={styles.overallCard}>
                <View style={styles.overallHeader}>
                  <Ionicons name="wallet" size={32} color="#4CAF50" />
                  <Text style={styles.overallTitle}>Toplam Portföy</Text>
                </View>
                <Text style={styles.overallValue}>
                  {formatCurrency(overallReport.overall.total_value)}
                </Text>
                <View style={styles.overallStats}>
                  <View style={styles.statItem}>
                    <Text style={styles.statLabel}>Yatırım</Text>
                    <Text style={styles.statValue}>
                      {formatCurrency(overallReport.overall.total_investment)}
                    </Text>
                  </View>
                  <View style={styles.statDivider} />
                  <View style={styles.statItem}>
                    <Text style={styles.statLabel}>Kar/Zarar</Text>
                    <Text
                      style={[
                        styles.statValue,
                        {
                          color:
                            overallReport.overall.total_profit_loss >= 0 ? '#4CAF50' : '#f44336',
                        },
                      ]}
                    >
                      {formatCurrency(overallReport.overall.total_profit_loss)}
                    </Text>
                    <Text
                      style={[
                        styles.statPercent,
                        {
                          color:
                            overallReport.overall.total_profit_loss >= 0 ? '#4CAF50' : '#f44336',
                        },
                      ]}
                    >
                      {formatPercent(overallReport.overall.total_profit_loss_percent)}
                    </Text>
                  </View>
                </View>
              </View>
            )}

            {/* Cash Card */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Nakit</Text>
              <View style={styles.cashCard}>
                <View style={styles.cashHeader}>
                  <Ionicons name="wallet-outline" size={24} color="#4CAF50" />
                  <Text style={styles.cashTitle}>Elimdeki Nakit</Text>
                </View>
                {editingCash ? (
                  <View style={styles.cashEditContainer}>
                    <TextInput
                      style={styles.cashInput}
                      placeholder="Nakit miktarı (TL)"
                      placeholderTextColor="#666"
                      value={cashAmount}
                      onChangeText={setCashAmount}
                      keyboardType="decimal-pad"
                    />
                    <View style={styles.cashButtons}>
                      <TouchableOpacity
                        style={[styles.cashButton, styles.cashButtonCancel]}
                        onPress={() => {
                          setEditingCash(false);
                          if (overallReport?.cash !== undefined) {
                            setCashAmount(overallReport.cash.toString());
                          }
                        }}
                      >
                        <Text style={styles.cashButtonText}>İptal</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.cashButton, styles.cashButtonSave]}
                        onPress={updateCash}
                        disabled={loading}
                      >
                        {loading ? (
                          <ActivityIndicator color="#fff" size="small" />
                        ) : (
                          <Text style={styles.cashButtonText}>Kaydet</Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  <View style={styles.cashDisplayContainer}>
                    <Text style={styles.cashAmount}>
                      {formatCurrency(overallReport?.cash || 0)}
                    </Text>
                    <TouchableOpacity
                      style={styles.cashEditButton}
                      onPress={() => setEditingCash(true)}
                    >
                      <Ionicons name="create-outline" size={20} color="#4CAF50" />
                      <Text style={styles.cashEditButtonText}>Düzenle</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </View>

            {/* Category Breakdown */}
            {overallReport && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Kategori Analizi</Text>
                <View style={styles.categoryRow}>
                  {/* Stocks */}
                  <View style={styles.categoryCard}>
                    <View style={styles.categoryHeader}>
                      <Ionicons name="trending-up" size={24} color="#4CAF50" />
                      <Text style={styles.categoryTitle}>Hisseler</Text>
                    </View>
                    <Text style={styles.categoryValue}>
                      {formatCurrency(overallReport.stocks.total_value)}
                    </Text>
                    <Text
                      style={[
                        styles.categoryProfit,
                        { color: overallReport.stocks.total_profit_loss >= 0 ? '#4CAF50' : '#f44336' },
                      ]}
                    >
                      {formatCurrency(overallReport.stocks.total_profit_loss)}
                    </Text>
                    <Text
                      style={[
                        styles.categoryPercent,
                        { color: overallReport.stocks.total_profit_loss >= 0 ? '#4CAF50' : '#f44336' },
                      ]}
                    >
                      {formatPercent(overallReport.stocks.total_profit_loss_percent)}
                    </Text>
                  </View>

                  {/* Forex */}
                  <View style={styles.categoryCard}>
                    <View style={styles.categoryHeader}>
                      <Ionicons name="cash" size={24} color="#4CAF50" />
                      <Text style={styles.categoryTitle}>Döviz</Text>
                    </View>
                    <Text style={styles.categoryValue}>
                      {formatCurrency(overallReport.forex.total_value)}
                    </Text>
                    <Text
                      style={[
                        styles.categoryProfit,
                        { color: overallReport.forex.total_profit_loss >= 0 ? '#4CAF50' : '#f44336' },
                      ]}
                    >
                      {formatCurrency(overallReport.forex.total_profit_loss)}
                    </Text>
                    <Text
                      style={[
                        styles.categoryPercent,
                        { color: overallReport.forex.total_profit_loss >= 0 ? '#4CAF50' : '#f44336' },
                      ]}
                    >
                      {formatPercent(overallReport.forex.total_profit_loss_percent)}
                    </Text>
                  </View>
                </View>
              </View>
            )}

            {/* Chart */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Portföy Geçmişi</Text>

              {/* Period Selector */}
              <View style={styles.periodSelector}>
                {periods.map((period) => (
                  <TouchableOpacity
                    key={period.key}
                    style={[
                      styles.periodButton,
                      selectedPeriod === period.key && styles.periodButtonActive,
                    ]}
                    onPress={() => setSelectedPeriod(period.key)}
                  >
                    <Text
                      style={[
                        styles.periodButtonText,
                        selectedPeriod === period.key && styles.periodButtonTextActive,
                      ]}
                    >
                      {period.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Chart */}
              {lineData.length > 0 ? (
                <View style={styles.chartContainer}>
                  <LineChart
                    data={lineData}
                    width={screenWidth - 96}
                    height={200}
                    color="#4CAF50"
                    thickness={2}
                    startFillColor="rgba(76, 175, 80, 0.3)"
                    endFillColor="rgba(76, 175, 80, 0.05)"
                    areaChart
                    curved
                    hideDataPoints={lineData.length > 15}
                    spacing={Math.max(30, (screenWidth - 120) / Math.max(lineData.length, 1))}
                    initialSpacing={5}
                    endSpacing={5}
                    noOfSections={4}
                    yAxisColor="#333"
                    xAxisColor="#333"
                    yAxisTextStyle={{ color: '#999', fontSize: 9 }}
                    xAxisLabelTextStyle={{ color: '#999', fontSize: 9, width: 40, textAlign: 'center' }}
                    hideRules
                    hideYAxisText={false}
                    pointerConfig={{
                      pointerStripHeight: 200,
                      pointerStripColor: '#4CAF50',
                      pointerStripWidth: 2,
                      pointerColor: '#4CAF50',
                      radius: 6,
                      pointerLabelWidth: 120,
                      pointerLabelHeight: 60,
                      activatePointersOnLongPress: false,
                      autoAdjustPointerLabelPosition: true,
                      pointerLabelComponent: (items: any) => {
                        return (
                          <View style={styles.tooltipContainer}>
                            <Text style={styles.tooltipValue}>
                              {formatCurrency(items[0].value)}
                            </Text>
                            <Text style={styles.tooltipLabel}>{items[0].label}</Text>
                          </View>
                        );
                      },
                    }}
                  />
                </View>
              ) : (
                <View style={styles.emptyChart}>
                  <Ionicons name="bar-chart-outline" size={64} color="#666" />
                  <Text style={styles.emptyChartText}>Grafik için yeterli veri yok</Text>
                  <Text style={styles.emptyChartSubtext}>
                    İşlemleriniz görüntülenecek
                  </Text>
                </View>
              )}
            </View>
          </>
        )}
      </ScrollView>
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
  loader: {
    marginTop: 64,
  },
  overallCard: {
    backgroundColor: '#1a1a1a',
    margin: 16,
    padding: 24,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  overallHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  overallTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  overallValue: {
    color: '#fff',
    fontSize: 36,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  overallStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statItem: {
    flex: 1,
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: '#333',
    marginHorizontal: 16,
  },
  statLabel: {
    color: '#999',
    fontSize: 12,
    marginBottom: 4,
  },
  statValue: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  statPercent: {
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
  categoryRow: {
    flexDirection: 'row',
    gap: 12,
  },
  categoryCard: {
    flex: 1,
    backgroundColor: '#1a1a1a',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333',
  },
  categoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  categoryTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  categoryValue: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  categoryProfit: {
    fontSize: 14,
    fontWeight: '600',
  },
  categoryPercent: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
  },
  periodSelector: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  periodButton: {
    flex: 1,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#1a1a1a',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#333',
  },
  periodButtonActive: {
    backgroundColor: 'rgba(76, 175, 80, 0.2)',
    borderColor: '#4CAF50',
  },
  periodButtonText: {
    color: '#999',
    fontSize: 14,
    fontWeight: '600',
  },
  periodButtonTextActive: {
    color: '#4CAF50',
  },
  chartContainer: {
    backgroundColor: '#1a1a1a',
    paddingVertical: 16,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333',
    overflow: 'hidden',
    alignItems: 'center',
  },
  tooltipContainer: {
    backgroundColor: '#1a1a1a',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#4CAF50',
  },
  tooltipValue: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  tooltipLabel: {
    color: '#999',
    fontSize: 12,
    marginTop: 4,
  },
  emptyChart: {
    backgroundColor: '#1a1a1a',
    padding: 48,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333',
  },
  emptyChartText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginTop: 16,
  },
  emptyChartSubtext: {
    color: '#999',
    fontSize: 14,
    marginTop: 8,
  },
  cashCard: {
    backgroundColor: '#1a1a1a',
    padding: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333',
  },
  cashHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  cashTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  cashDisplayContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cashAmount: {
    color: '#4CAF50',
    fontSize: 28,
    fontWeight: 'bold',
  },
  cashEditButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    backgroundColor: 'rgba(76, 175, 80, 0.2)',
    borderRadius: 8,
  },
  cashEditButtonText: {
    color: '#4CAF50',
    fontSize: 14,
    fontWeight: '600',
  },
  cashEditContainer: {
    gap: 12,
  },
  cashInput: {
    backgroundColor: '#2a2a2a',
    color: '#fff',
    padding: 16,
    borderRadius: 12,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  cashButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  cashButton: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  cashButtonCancel: {
    backgroundColor: '#333',
  },
  cashButtonSave: {
    backgroundColor: '#4CAF50',
  },
  cashButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
});
