import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { LanguageProvider, useTranslation } from './src/i18n';
import { CurrencyProvider } from './src/context/CurrencyContext';
import { AlertProvider, useAlert } from './src/context/AlertContext';
import { CalculatorScreen } from './src/screens/CalculatorScreen';
import { InventoryScreen } from './src/screens/InventoryScreen';
import { StatsScreen } from './src/screens/StatsScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { DealScannerScreen } from './src/screens/DealScannerScreen';
import { ProModal } from './src/components/ProModal';
import { OnboardingModal } from './src/components/OnboardingModal';
import { AdBanner } from './src/components/AdBanner';
import { hasSeenOnboarding } from './src/services/onboarding';
import { scheduleSmartNotifications } from './src/services/notifications';
import { initIapConnection } from './src/services/purchaseService';
import { triggerHaptic } from './src/services/haptics';

type Tab = 'calculator' | 'inventory' | 'scanner' | 'stats' | 'settings';

function MainApp() {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const { strings } = useTranslation();
  const { showAlert } = useAlert();
  const [activeTab, setActiveTab] = useState<Tab>('calculator');
  const [inventoryRefreshKey, setInventoryRefreshKey] = useState<number>(0);
  const [proModalVisible, setProModalVisible] = useState<boolean>(false);
  const [onboardingVisible, setOnboardingVisible] = useState<boolean>(() => !hasSeenOnboarding());

  useEffect(() => {
    scheduleSmartNotifications();
    initIapConnection();
  }, []);

  const handleSaveFromCalculator = () => {
    setInventoryRefreshKey((prev) => prev + 1);
    showAlert({
      title: strings.calculator.saveSuccess,
      message: strings.calculator.saveSuccessDesc,
      type: 'success',
      buttons: [
        {
          text: strings.calculator.goToInventory,
          onPress: () => setActiveTab('inventory'),
        },
        { text: strings.calculator.stayHere, style: 'cancel' },
      ],
    });
  };

  const inactiveTabColor = isDark ? '#64748B' : '#94A3B8';

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {/* Main Content Area */}
      <View style={styles.content}>
        {activeTab === 'calculator' && (
          <CalculatorScreen onSaveItemSuccess={handleSaveFromCalculator} />
        )}
        {activeTab === 'inventory' && (
          <InventoryScreen
            key={inventoryRefreshKey}
            onOpenProModal={() => setProModalVisible(true)}
          />
        )}
        {activeTab === 'scanner' && (
          <DealScannerScreen
            proRefreshKey={inventoryRefreshKey}
            onOpenProModal={() => setProModalVisible(true)}
            onItemSaved={() => {
              setInventoryRefreshKey((prev) => prev + 1);
              showAlert({
                title: strings.common.success,
                message: strings.dealScanner.savedSuccess,
                icon: 'checkmark-circle',
                iconColor: '#10B981',
                iconBgColor: isDark ? 'rgba(16,185,129,0.2)' : '#ECFDF5',
                buttons: [
                  {
                    text: strings.calculator.goToInventory,
                    onPress: () => setActiveTab('inventory'),
                  },
                  { text: strings.calculator.stayHere, style: 'cancel' },
                ],
              });
            }}
          />
        )}
        {activeTab === 'stats' && (
          <StatsScreen
            key={`stats-${inventoryRefreshKey}`}
            onNavigateToInventory={() => setActiveTab('inventory')}
            onOpenProModal={() => setProModalVisible(true)}
          />
        )}
        {activeTab === 'settings' && (
          <SettingsScreen
            key={`settings-${inventoryRefreshKey}`}
            onDataRestored={() => setInventoryRefreshKey((prev) => prev + 1)}
            onOpenProModal={() => setProModalVisible(true)}
            onOpenTutorial={() => setOnboardingVisible(true)}
          />
        )}
      </View>

      {/* Pro Upgrade Banner for Free Users (Hidden when Pro) */}
      <AdBanner
        key={`adbanner-${inventoryRefreshKey}`}
        onUpgradePress={() => setProModalVisible(true)}
      />

      {/* Bottom Tab Bar with Material You active pill & exact bottom safe area inset */}
      <View
        style={[
          styles.tabBar,
          {
            backgroundColor: colors.tabBarBg,
            borderTopColor: colors.tabBarBorder,
            paddingBottom: Math.max(insets.bottom, 10),
          },
        ]}
      >
        {(
          [
            { id: 'calculator', label: strings.tabs.calculator, activeIcon: 'calculator', inactiveIcon: 'calculator-outline' },
            { id: 'inventory', label: strings.tabs.inventory, activeIcon: 'pricetags', inactiveIcon: 'pricetags-outline' },
            { id: 'scanner', label: strings.tabs.scanner, activeIcon: 'sparkles', inactiveIcon: 'sparkles-outline' },
            { id: 'stats', label: strings.tabs.stats, activeIcon: 'bar-chart', inactiveIcon: 'bar-chart-outline' },
            { id: 'settings', label: strings.tabs.settings, activeIcon: 'settings', inactiveIcon: 'settings-outline' },
          ] as const
        ).map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              style={styles.tabItem}
              onPress={() => {
                if (activeTab !== tab.id) {
                  triggerHaptic(10);
                  setActiveTab(tab.id);
                }
              }}
              activeOpacity={0.75}
            >
              <View
                style={[
                  styles.tabIconPill,
                  isActive && { backgroundColor: colors.primaryBg },
                ]}
              >
                <Ionicons
                  name={isActive ? tab.activeIcon : tab.inactiveIcon}
                  size={20}
                  color={isActive ? colors.primary : inactiveTabColor}
                />
              </View>
              <Text
                style={[
                  styles.tabLabel,
                  { color: isActive ? colors.primary : inactiveTabColor },
                  isActive && styles.tabLabelActive,
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Pro Modal */}
      <ProModal
        visible={proModalVisible}
        onClose={() => setProModalVisible(false)}
        onProUnlocked={() => {
          setInventoryRefreshKey((prev) => prev + 1);
        }}
      />

      {/* Interactive Onboarding Tutorial */}
      <OnboardingModal
        visible={onboardingVisible}
        onClose={() => setOnboardingVisible(false)}
      />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <LanguageProvider>
          <CurrencyProvider>
            <AlertProvider>
              <MainApp />
            </AlertProvider>
          </CurrencyProvider>
        </LanguageProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 11,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabIconPill: {
    width: 52,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  tabLabelActive: {
    fontWeight: '700',
  },
});
