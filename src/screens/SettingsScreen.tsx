import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  Switch,
  Image,
  Modal,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, AccentTheme } from '../context/ThemeContext';
import { useTranslation, LanguageMode } from '../i18n';
import { useCurrency } from '../context/CurrencyContext';
import { useAlert } from '../context/AlertContext';
import { exportBackup, importBackup } from '../services/backup';
import { addXP, XP_REWARDS, getUserXP, getLevelInfo } from '../services/gamification';
import { isProUser } from '../services/proManager';
import { isHapticsEnabled, setHapticsEnabled, triggerHaptic } from '../services/haptics';
import {
  areNotificationsEnabled,
  setNotificationsEnabled,
  scheduleSmartNotifications,
  sendTestNotification,
} from '../services/notifications';
import {
  getSavedFiscalMode,
  setFiscalMode,
  FiscalSettingMode,
  CurrencyPreference,
} from '../services/fiscalManager';

interface SettingsScreenProps {
  onDataRestored?: () => void;
  onOpenProModal?: () => void;
  onOpenTutorial?: () => void;
}

type SettingsLayer = 'appearance' | 'locale' | 'fiscal' | 'backup' | 'faq' | null;

const VIP_ACCENT_THEMES = [
  {
    id: 'classic' as const,
    name: 'Classico Indigo',
    primary: '#6366F1',
    requiredLevel: 1,
    isProOnly: false,
    badge: '🔷',
  },
  {
    id: 'gold' as const,
    name: 'Oro Onyx Prestige',
    primary: '#F59E0B',
    requiredLevel: 4,
    isProOnly: true,
    badge: '👑',
  },
  {
    id: 'emerald' as const,
    name: 'Smeraldo Luxury',
    primary: '#10B981',
    requiredLevel: 6,
    isProOnly: true,
    badge: '💎',
  },
  {
    id: 'cyberpunk' as const,
    name: 'Neon Cyberpunk',
    primary: '#EC4899',
    requiredLevel: 8,
    isProOnly: true,
    badge: '⚡',
  },
];

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  onDataRestored,
  onOpenProModal,
  onOpenTutorial,
}) => {
  const insets = useSafeAreaInsets();
  const { colors, isDark, themeMode, setThemeMode, accentTheme, setAccentTheme } = useTheme();
  const { strings, languageMode, setLanguageMode } = useTranslation();
  const { currencyPreference, setCurrencyPreference } = useCurrency();
  const { showAlert } = useAlert();

  const [activeLayer, setActiveLayer] = useState<SettingsLayer>(null);
  const [expandedFaqIndex, setExpandedFaqIndex] = useState<number | null>(0);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isPro] = useState<boolean>(() => isProUser());
  const [notificationsActive, setNotificationsActive] = useState<boolean>(() => areNotificationsEnabled());
  const [hapticsActive, setHapticsActive] = useState<boolean>(() => isHapticsEnabled());
  const [fiscalMode, setFiscalModeState] = useState<FiscalSettingMode>(() => getSavedFiscalMode());

  const userLevel = useMemo(() => getLevelInfo(getUserXP()), []);
  const currentLevel = userLevel.levelNumber;

  const handleSelectFiscalMode = (mode: FiscalSettingMode) => {
    setFiscalModeState(mode);
    setFiscalMode(mode);
    triggerHaptic(8);
  };

  const handleSelectCurrency = (pref: CurrencyPreference) => {
    setCurrencyPreference(pref);
    triggerHaptic(8);
  };

  const handleSelectAccent = (theme: typeof VIP_ACCENT_THEMES[number]) => {
    if (theme.id === 'classic') {
      setAccentTheme('classic');
      triggerHaptic(8);
      return;
    }

    if (!isPro) {
      showAlert({
        title: strings.settings.themeProReservedTitle,
        message: strings.settings.themeProReservedMsg.replace('{name}', theme.name),
        type: 'warning',
        buttons: [
          { text: strings.common.cancel, style: 'cancel' },
          {
            text: strings.settings.proCardBtn,
            onPress: () => {
              setActiveLayer(null);
              if (onOpenProModal) onOpenProModal();
            },
          },
        ],
      });
      return;
    }

    if (currentLevel < theme.requiredLevel) {
      showAlert({
        title: strings.settings.themeLevelLockedTitle,
        message: strings.settings.themeLevelLockedMsg
          .replace('{name}', theme.name)
          .replace('{req}', theme.requiredLevel.toString())
          .replace('{curr}', currentLevel.toString()),
        type: 'info',
      });
      return;
    }

    setAccentTheme(theme.id as AccentTheme);
    triggerHaptic(10);
  };

  const handleToggleNotifications = async (val: boolean) => {
    setNotificationsActive(val);
    setNotificationsEnabled(val);
    triggerHaptic(10);
    if (val) {
      await scheduleSmartNotifications();
    }
  };

  const handleSendTestNotification = async () => {
    const ok = await sendTestNotification();
    if (ok) {
      showAlert({
        title: strings.settings.notifSentTitle,
        message: strings.settings.notifSentMsg,
        type: 'success',
      });
    } else {
      showAlert({
        title: strings.settings.notifPermissionTitle,
        message: strings.settings.notifPermissionMsg,
        type: 'warning',
      });
    }
  };

  const handleContactSupport = async () => {
    const supportEmail = 'reselltrackersupport@gmail.com';
    const appVersion = require('../../app.json')?.expo?.version || '1.5.2';
    const subject = encodeURIComponent(`Supporto ResellTracker v${appVersion}`);
    const body = encodeURIComponent(
      'Ciao Team di Assistenza,\n\nTi contatto in merito all\'app ResellTracker:\n\n'
    );
    const mailtoUrl = `mailto:${supportEmail}?subject=${subject}&body=${body}`;

    try {
      const canOpen = await Linking.canOpenURL(mailtoUrl);
      if (canOpen) {
        await Linking.openURL(mailtoUrl);
      } else {
        showAlert({
          title: strings.settings.supportEmailTitle,
          message: strings.settings.supportEmailMsg.replace('{email}', supportEmail),
          type: 'info',
        });
      }
    } catch {
      showAlert({
        title: strings.settings.supportEmailTitle,
        message: strings.settings.supportEmailMsg.replace('{email}', supportEmail),
        type: 'info',
      });
    }
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const res = await exportBackup();
      if (res.success) {
        addXP(XP_REWARDS.BACKUP_SAVED, 'Backup archivio');
        showAlert({
          title: strings.settings.backupSavedTitle,
          message: res.message,
          type: 'success',
        });
      } else {
        showAlert({
          title: strings.settings.backupTitle,
          message:
            res.message === 'La condivisione file non è supportata su questo dispositivo.'
              ? strings.settings.backupShareNotSupported
              : res.message === 'Il tuo inventario è vuoto: inserisci almeno un articolo prima di creare il backup.'
              ? strings.settings.backupEmptyMsg
              : res.message,
          type: 'warning',
        });
      }
    } catch (err: any) {
      console.error('Export error:', err);
    } finally {
      setIsExporting(false);
    }
  };

  const handleImport = async () => {
    setIsImporting(true);
    try {
      const res = await importBackup();
      if (!res.success && res.message === 'Nessun file selezionato.') {
        return;
      }
      let finalMessage = res.message;
      if (res.success) {
        finalMessage = strings.settings.restoreSuccessMsg.replace('{count}', res.count.toString());
      } else if (res.message === 'Formato file non valido. Seleziona un backup valido di ResellTracker (.json).') {
        finalMessage = strings.settings.backupInvalidFormatMsg;
      }

      showAlert({
        title: res.success ? strings.settings.restoreSuccessTitle : strings.common.attention,
        message: finalMessage,
        type: res.success ? 'success' : 'error',
      });
      if (res.success && onDataRestored) {
        onDataRestored();
      }
    } catch (err: any) {
      console.error('Import error:', err);
      showAlert({
        title: strings.common.attention,
        message: err?.message || strings.common.error,
        type: 'error',
      });
    } finally {
      setIsImporting(false);
    }
  };

  // Summary labels for compact rows
  const themeSummary =
    themeMode === 'light'
      ? strings.settings.themeLight
      : themeMode === 'dark'
      ? strings.settings.themeDark
      : strings.settings.themeSystem;

  const langSummary =
    languageMode === 'system'
      ? strings.settings.langSystem
      : languageMode.toUpperCase();

  const currencySummary =
    currencyPreference === 'auto' ? 'Auto' : currencyPreference;

  const fiscalSummary =
    fiscalMode === 'auto'
      ? 'Auto'
      : fiscalMode === 'eu_dac7'
      ? 'DAC7'
      : fiscalMode === 'us_1099k'
      ? '1099-K'
      : fiscalMode === 'uk_hmrc'
      ? 'HMRC'
      : 'Off';

  const appVersion = require('../../app.json')?.expo?.version || '1.5.2';
  const faqsList = strings.settings.faqs || [];

  const getLayerTitle = () => {
    if (activeLayer === 'appearance') return `${strings.settings.themeTitle} & VIP`;
    if (activeLayer === 'locale') return `${strings.settings.languageTitle} & ${strings.settings.currencyTitle}`;
    if (activeLayer === 'fiscal') return strings.settings.fiscalRegimeTitle;
    if (activeLayer === 'backup') return strings.settings.backupTitle;
    if (activeLayer === 'faq') return strings.settings.faqHeading;
    return '';
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: Math.max(insets.top, 16) }]}>
      {/* Compact Header */}
      <View style={[styles.header, { borderBottomColor: colors.cardBorder }]}>
        <Text style={[styles.headerSubtitle, { color: colors.primary }]}>{strings.settings.headerSubtitle}</Text>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>{strings.settings.headerTitle}</Text>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Pro Status / Upgrade Card */}
        {!isPro && onOpenProModal ? (
          <TouchableOpacity
            style={styles.proUpgradeCard}
            onPress={onOpenProModal}
            activeOpacity={0.85}
          >
            <View style={styles.proHeaderRow}>
              <View style={styles.proTitleGroup}>
                <Ionicons name="sparkles" size={18} color="#F59E0B" />
                <Text style={styles.proTitle}>{strings.settings.proCardTitle}</Text>
              </View>
              <View style={styles.proPriceTag}>
                <Text style={styles.proPriceText}>PRO ✨</Text>
              </View>
            </View>
            <Text style={styles.proDesc}>{strings.settings.proCardDesc}</Text>
          </TouchableOpacity>
        ) : isPro ? (
          <View
            style={[
              styles.proActiveCard,
              {
                backgroundColor: isDark ? '#064E3B' : '#ECFDF5',
                borderColor: isDark ? '#059669' : '#A7F3D0',
              },
            ]}
          >
            <View style={styles.proActiveHeader}>
              <View style={styles.proActiveTitleGroup}>
                <Ionicons name="checkmark-circle" size={20} color="#10B981" />
                <Text style={[styles.proActiveTitle, { color: isDark ? '#ECFDF5' : '#065F46' }]}>
                  {strings.settings.proActiveTitle}
                </Text>
              </View>
              <View style={styles.proActivePill}>
                <Text style={styles.proActivePillText}>PRO</Text>
              </View>
            </View>
            <Text style={[styles.proActiveDesc, { color: isDark ? '#A7F3D0' : '#047857' }]}>
              {strings.settings.proActiveDesc}
            </Text>
          </View>
        ) : null}

        {/* 2. Preferences Group (Compact Layered Rows) */}
        <View style={[styles.groupCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          {/* Appearance & VIP Themes */}
          <TouchableOpacity
            style={[styles.menuRow, { borderBottomColor: colors.cardBorder }]}
            onPress={() => {
              triggerHaptic(8);
              setActiveLayer('appearance');
            }}
            activeOpacity={0.7}
          >
            <View style={[styles.rowIconWrap, { backgroundColor: isDark ? 'rgba(99,102,241,0.2)' : '#EEF2FF' }]}>
              <Ionicons name="color-palette-outline" size={18} color={colors.primary} />
            </View>
            <Text style={[styles.rowTitle, { color: colors.textPrimary }]} numberOfLines={1}>
              {strings.settings.themeTitle}
            </Text>
            <Text style={[styles.rowValue, { color: colors.textMuted }]}>{themeSummary}</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </TouchableOpacity>

          {/* Language & Currency */}
          <TouchableOpacity
            style={[styles.menuRow, { borderBottomColor: colors.cardBorder }]}
            onPress={() => {
              triggerHaptic(8);
              setActiveLayer('locale');
            }}
            activeOpacity={0.7}
          >
            <View style={[styles.rowIconWrap, { backgroundColor: isDark ? 'rgba(16,185,129,0.18)' : '#ECFDF5' }]}>
              <Ionicons name="globe-outline" size={18} color="#10B981" />
            </View>
            <Text style={[styles.rowTitle, { color: colors.textPrimary }]} numberOfLines={1}>
              {strings.settings.languageTitle} & {strings.settings.currencyTitle}
            </Text>
            <Text style={[styles.rowValue, { color: colors.textMuted }]}>
              {langSummary} · {currencySummary}
            </Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </TouchableOpacity>

          {/* Fiscal Regime Monitor */}
          <TouchableOpacity
            style={[styles.menuRow, { borderBottomColor: colors.cardBorder }]}
            onPress={() => {
              triggerHaptic(8);
              setActiveLayer('fiscal');
            }}
            activeOpacity={0.7}
          >
            <View style={[styles.rowIconWrap, { backgroundColor: isDark ? 'rgba(245,158,11,0.18)' : '#FFFBEB' }]}>
              <Ionicons name="document-text-outline" size={18} color="#F59E0B" />
            </View>
            <Text style={[styles.rowTitle, { color: colors.textPrimary }]} numberOfLines={1}>
              {strings.settings.fiscalRegimeTitle}
            </Text>
            <Text style={[styles.rowValue, { color: colors.textMuted }]}>{fiscalSummary}</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </TouchableOpacity>

          {/* Smart Notifications Inline Switch */}
          <View style={[styles.menuRow, { borderBottomColor: colors.cardBorder }]}>
            <View style={[styles.rowIconWrap, { backgroundColor: isDark ? 'rgba(99,102,241,0.2)' : '#EEF2FF' }]}>
              <Ionicons name="notifications-outline" size={18} color="#6366F1" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                {strings.settings.notificationsTitle}
              </Text>
              {notificationsActive && (
                <TouchableOpacity onPress={handleSendTestNotification} activeOpacity={0.7}>
                  <Text style={styles.inlineTestLink}>{strings.settings.sendTestNotif}</Text>
                </TouchableOpacity>
              )}
            </View>
            <Switch
              value={notificationsActive}
              onValueChange={handleToggleNotifications}
              trackColor={{ false: isDark ? '#374151' : '#CBD5E1', true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>

          {/* Haptics / Vibration Inline Switch */}
          <View style={[styles.menuRow, styles.menuRowLast]}>
            <View style={[styles.rowIconWrap, { backgroundColor: isDark ? 'rgba(236,72,153,0.18)' : '#FDF2F8' }]}>
              <Ionicons name="phone-portrait-outline" size={18} color="#EC4899" />
            </View>
            <Text style={[styles.rowTitle, { color: colors.textPrimary }]} numberOfLines={1}>
              {strings.settings.hapticsTitle}
            </Text>
            <Switch
              value={hapticsActive}
              onValueChange={(val) => {
                setHapticsActive(val);
                setHapticsEnabled(val);
                if (val) triggerHaptic(12);
              }}
              trackColor={{ false: isDark ? '#374151' : '#CBD5E1', true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        {/* 3. Data, Guide & Support Group */}
        <View style={[styles.groupCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          {/* Backup & Restore */}
          <TouchableOpacity
            style={[styles.menuRow, { borderBottomColor: colors.cardBorder }]}
            onPress={() => {
              triggerHaptic(8);
              setActiveLayer('backup');
            }}
            activeOpacity={0.7}
          >
            <View style={[styles.rowIconWrap, { backgroundColor: isDark ? 'rgba(16,185,129,0.18)' : '#ECFDF5' }]}>
              <Ionicons name="cloud-done-outline" size={18} color="#10B981" />
            </View>
            <Text style={[styles.rowTitle, { color: colors.textPrimary }]} numberOfLines={1}>
              {strings.settings.backupTitle}
            </Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </TouchableOpacity>

          {/* FAQs Layer */}
          <TouchableOpacity
            style={[styles.menuRow, { borderBottomColor: colors.cardBorder }]}
            onPress={() => {
              triggerHaptic(8);
              setActiveLayer('faq');
            }}
            activeOpacity={0.7}
          >
            <View style={[styles.rowIconWrap, { backgroundColor: isDark ? 'rgba(99,102,241,0.2)' : '#EEF2FF' }]}>
              <Ionicons name="help-circle-outline" size={18} color="#6366F1" />
            </View>
            <Text style={[styles.rowTitle, { color: colors.textPrimary }]} numberOfLines={1}>
              {strings.settings.faqHeading}
            </Text>
            <View style={[styles.countBadge, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9' }]}>
              <Text style={[styles.countBadgeText, { color: colors.textSecondary }]}>{faqsList.length}</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </TouchableOpacity>

          {/* Interactive Tutorial */}
          {onOpenTutorial && (
            <TouchableOpacity
              style={[styles.menuRow, { borderBottomColor: colors.cardBorder }]}
              onPress={() => {
                triggerHaptic(8);
                onOpenTutorial();
              }}
              activeOpacity={0.7}
            >
              <View style={[styles.rowIconWrap, { backgroundColor: isDark ? 'rgba(168,85,247,0.2)' : '#FAF5FF' }]}>
                <Ionicons name="sparkles-outline" size={18} color="#A855F7" />
              </View>
              <Text style={[styles.rowTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                {strings.settings.tutorialCardTitle}
              </Text>
              <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
            </TouchableOpacity>
          )}

          {/* Contact Support */}
          <TouchableOpacity
            style={[styles.menuRow, styles.menuRowLast]}
            onPress={handleContactSupport}
            activeOpacity={0.7}
          >
            <View style={[styles.rowIconWrap, { backgroundColor: isDark ? 'rgba(59,130,246,0.2)' : '#EFF6FF' }]}>
              <Ionicons name="mail-outline" size={18} color="#3B82F6" />
            </View>
            <Text style={[styles.rowTitle, { color: colors.textPrimary }]} numberOfLines={1}>
              {strings.settings.contactSupportBtn}
            </Text>
            <Ionicons name="open-outline" size={15} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* 4. Compact Footer: App Info & Privacy */}
        <View style={styles.footerCard}>
          <View style={styles.footerTopRow}>
            <Image
              source={require('../../assets/icon.png')}
              style={styles.appLogoSmall}
              resizeMode="cover"
            />
            <View>
              <Text style={[styles.infoTitle, { color: colors.textPrimary }]}>
                ResellTracker v{appVersion}
              </Text>
              <Text style={[styles.infoSub, { color: colors.textMuted }]}>
                100% Local-First · Zero Ads · Offline Ready
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.privacyLinkButton, { borderColor: colors.cardBorder }]}
            onPress={() => Linking.openURL('https://amentadavide6-sudo.github.io/resell-tracker/')}
            activeOpacity={0.7}
          >
            <Ionicons name="shield-checkmark-outline" size={14} color={colors.primary} />
            <Text style={[styles.privacyLinkText, { color: colors.primary }]}>
              Privacy Policy
            </Text>
            <Ionicons name="open-outline" size={12} color={colors.primary} />
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Dedicated Settings Sub-Layer Modal */}
      <Modal
        visible={activeLayer !== null}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setActiveLayer(null)}
      >
        <View
          style={[
            styles.layerRoot,
            { backgroundColor: colors.background, paddingTop: Math.max(insets.top, 16) },
          ]}
        >
          <View style={[styles.layerHeader, { borderBottomColor: colors.cardBorder }]}>
            <TouchableOpacity
              style={[styles.layerBackBtn, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
              onPress={() => setActiveLayer(null)}
              activeOpacity={0.75}
            >
              <Ionicons name="arrow-back" size={20} color={colors.textPrimary} />
            </TouchableOpacity>
            <Text style={[styles.layerTitle, { color: colors.textPrimary }]} numberOfLines={1}>
              {getLayerTitle()}
            </Text>
            <View style={{ width: 38 }} />
          </View>

          <ScrollView
            contentContainerStyle={[styles.layerScroll, { paddingBottom: Math.max(insets.bottom, 24) + 20 }]}
            showsVerticalScrollIndicator={false}
          >
            {/* LAYER 1: APPEARANCE & VIP THEMES */}
            {activeLayer === 'appearance' && (
              <>
                <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                  <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>{strings.settings.themeTitle}</Text>
                  <Text style={[styles.cardDescription, { color: colors.textSecondary }]}>
                    {strings.settings.themeDesc}
                  </Text>
                  <View style={[styles.themePillsRow, { backgroundColor: isDark ? '#111827' : '#F1F5F9' }]}>
                    {(['light', 'dark', 'system'] as const).map((mode) => {
                      const isSelected = themeMode === mode;
                      const label =
                        mode === 'light'
                          ? strings.settings.themeLight
                          : mode === 'dark'
                          ? strings.settings.themeDark
                          : strings.settings.themeSystem;
                      const iconName = mode === 'light' ? 'sunny' : mode === 'dark' ? 'moon' : 'phone-portrait';
                      return (
                        <TouchableOpacity
                          key={mode}
                          style={[
                            styles.themePill,
                            isSelected && { backgroundColor: colors.card, elevation: 2 },
                          ]}
                          onPress={() => {
                            setThemeMode(mode);
                            triggerHaptic(8);
                          }}
                          activeOpacity={0.7}
                        >
                          <Ionicons
                            name={iconName}
                            size={15}
                            color={isSelected ? colors.primary : colors.textMuted}
                            style={{ marginRight: 4 }}
                          />
                          <Text
                            style={[
                              styles.themePillText,
                              { color: isSelected ? colors.textPrimary : colors.textMuted },
                              isSelected && { fontWeight: '700' },
                            ]}
                          >
                            {label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                  <View style={styles.cardHeaderRow}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                      <Ionicons name="color-palette" size={20} color="#F59E0B" />
                      <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>{strings.settings.vipThemesTitle}</Text>
                    </View>
                    <View
                      style={[
                        styles.proBadgeMini,
                        { backgroundColor: isPro ? (isDark ? '#064E3B' : '#D1FAE5') : (isDark ? '#451A03' : '#FEF3C7') },
                      ]}
                    >
                      <Text style={[styles.proBadgeMiniText, { color: isPro ? '#059669' : '#D97706' }]}>
                        {isPro ? strings.settings.vipThemesProBadge : strings.settings.vipThemesLockedBadge}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.cardDescription, { color: colors.textSecondary }]}>
                    {isPro ? strings.settings.vipThemesDescPro : strings.settings.vipThemesDescFree}
                  </Text>

                  <View style={styles.accentGrid}>
                    {VIP_ACCENT_THEMES.map((theme) => {
                      const isSelected = accentTheme === theme.id;
                      const isLockedForLevel = isPro && currentLevel < theme.requiredLevel;
                      const isLockedForPro = !isPro && theme.isProOnly;
                      const isLocked = isLockedForPro || isLockedForLevel;

                      return (
                        <TouchableOpacity
                          key={theme.id}
                          style={[
                            styles.accentCard,
                            {
                              backgroundColor: isDark ? '#111827' : '#F8FAFC',
                              borderColor: isSelected ? theme.primary : colors.cardBorder,
                              borderWidth: isSelected ? 2 : 1,
                            },
                          ]}
                          onPress={() => handleSelectAccent(theme)}
                          activeOpacity={0.7}
                        >
                          <View style={styles.accentCardHeader}>
                            <View style={[styles.accentColorCircle, { backgroundColor: theme.primary }]} />
                            {isLocked ? (
                              <Ionicons
                                name="lock-closed"
                                size={14}
                                color={isLockedForPro ? '#F59E0B' : colors.textMuted}
                              />
                            ) : isSelected ? (
                              <Ionicons name="checkmark-circle" size={16} color={theme.primary} />
                            ) : null}
                          </View>
                          <Text style={[styles.accentName, { color: colors.textPrimary }]} numberOfLines={1}>
                            {theme.badge}{' '}
                            {theme.id === 'classic'
                              ? strings.settings.themeClassic
                              : theme.id === 'gold'
                              ? strings.settings.themeGold
                              : theme.id === 'emerald'
                              ? strings.settings.themeEmerald
                              : strings.settings.themeCyberpunk}
                          </Text>
                          <Text style={[styles.accentRequirement, { color: isLocked ? colors.textMuted : '#10B981' }]}>
                            {theme.id === 'classic'
                              ? strings.settings.themeDefault
                              : isLockedForPro
                              ? strings.settings.themeRequiresPro
                              : isLockedForLevel
                              ? strings.settings.themeLevelXp.replace('{level}', theme.requiredLevel.toString())
                              : strings.settings.themeUnlocked}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              </>
            )}

            {/* LAYER 2: LANGUAGE & CURRENCY */}
            {activeLayer === 'locale' && (
              <>
                <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                  <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>{strings.settings.languageTitle}</Text>
                  <Text style={[styles.cardDescription, { color: colors.textSecondary }]}>
                    {strings.settings.languageDesc}
                  </Text>
                  <View style={styles.langGrid}>
                    {(
                      [
                        { id: 'system' as LanguageMode, label: strings.settings.langSystem, flag: '🌐' },
                        { id: 'it' as LanguageMode, label: 'Italiano', flag: '🇮🇹' },
                        { id: 'en' as LanguageMode, label: 'English', flag: '🇬🇧' },
                        { id: 'es' as LanguageMode, label: 'Español', flag: '🇪🇸' },
                        { id: 'fr' as LanguageMode, label: 'Français', flag: '🇫🇷' },
                        { id: 'de' as LanguageMode, label: 'Deutsch', flag: '🇩🇪' },
                      ] as const
                    ).map((lang) => {
                      const isSelected = languageMode === lang.id;
                      return (
                        <TouchableOpacity
                          key={lang.id}
                          style={[
                            styles.langChip,
                            {
                              backgroundColor: isDark ? '#111827' : '#F1F5F9',
                              borderColor: isSelected ? colors.primary : colors.cardBorder,
                            },
                            isSelected && {
                              backgroundColor: isDark ? '#1E1B4B' : '#EEF2FF',
                              borderWidth: 1.5,
                            },
                          ]}
                          onPress={() => {
                            setLanguageMode(lang.id);
                            triggerHaptic(8);
                          }}
                          activeOpacity={0.7}
                        >
                          <Text style={styles.langFlag}>{lang.flag}</Text>
                          <Text
                            style={[
                              styles.langText,
                              { color: isSelected ? colors.primary : colors.textPrimary },
                              isSelected && { fontWeight: '800' },
                            ]}
                          >
                            {lang.label}
                          </Text>
                          {isSelected && (
                            <Ionicons name="checkmark-circle" size={16} color={colors.primary} style={{ marginLeft: 'auto' }} />
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                  <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>{strings.settings.currencyTitle}</Text>
                  <Text style={[styles.cardDescription, { color: colors.textSecondary }]}>
                    {strings.settings.currencyDesc}
                  </Text>
                  <View style={[styles.themePillsRow, { backgroundColor: isDark ? '#111827' : '#F1F5F9' }]}>
                    {[
                      { id: 'auto' as const, label: strings.settings.currencyAuto },
                      { id: 'EUR' as const, label: strings.settings.currencyEur },
                      { id: 'USD' as const, label: strings.settings.currencyUsd },
                      { id: 'GBP' as const, label: strings.settings.currencyGbp },
                    ].map((item) => {
                      const isSelected = currencyPreference === item.id;
                      return (
                        <TouchableOpacity
                          key={item.id}
                          style={[
                            styles.themePill,
                            isSelected && { backgroundColor: colors.card, elevation: 2 },
                          ]}
                          onPress={() => handleSelectCurrency(item.id)}
                          activeOpacity={0.7}
                        >
                          <Text
                            style={[
                              styles.themePillText,
                              { color: isSelected ? colors.textPrimary : colors.textMuted },
                              isSelected && { fontWeight: '700' },
                            ]}
                          >
                            {item.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              </>
            )}

            {/* LAYER 3: FISCAL MONITOR */}
            {activeLayer === 'fiscal' && (
              <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                <Text style={[styles.cardDescription, { color: colors.textSecondary }]}>
                  {strings.settings.fiscalRegimeDesc}
                </Text>
                <View style={styles.langGrid}>
                  {[
                    { id: 'auto' as const, label: strings.settings.fiscalAuto, flag: '🌐' },
                    { id: 'eu_dac7' as const, label: strings.settings.fiscalEu, flag: '🇪🇺' },
                    { id: 'us_1099k' as const, label: strings.settings.fiscalUs, flag: '🇺🇸' },
                    { id: 'uk_hmrc' as const, label: strings.settings.fiscalUk, flag: '🇬🇧' },
                    { id: 'none' as const, label: strings.settings.fiscalNone, flag: '🚫' },
                  ].map((item) => {
                    const isSelected = fiscalMode === item.id;
                    return (
                      <TouchableOpacity
                        key={item.id}
                        style={[
                          styles.langChip,
                          {
                            backgroundColor: isDark ? '#111827' : '#F1F5F9',
                            borderColor: isSelected ? colors.primary : colors.cardBorder,
                          },
                          isSelected && {
                            backgroundColor: isDark ? '#1E1B4B' : '#EEF2FF',
                            borderWidth: 1.5,
                          },
                        ]}
                        onPress={() => handleSelectFiscalMode(item.id)}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.langFlag}>{item.flag}</Text>
                        <Text
                          style={[
                            styles.langText,
                            { color: isSelected ? colors.primary : colors.textPrimary },
                            isSelected && { fontWeight: '800' },
                          ]}
                        >
                          {item.label}
                        </Text>
                        {isSelected && (
                          <Ionicons name="checkmark-circle" size={16} color={colors.primary} style={{ marginLeft: 'auto' }} />
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {/* LAYER 4: BACKUP & RESTORE */}
            {activeLayer === 'backup' && (
              <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                <Text style={[styles.cardDescription, { color: colors.textSecondary }]}>
                  {strings.settings.backupDesc}
                </Text>
                <View style={styles.backupButtonsRow}>
                  <TouchableOpacity
                    style={[styles.exportBtn, isDark && { backgroundColor: '#064E3B', borderColor: '#059669' }]}
                    onPress={handleExport}
                    disabled={isExporting}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="share-outline" size={18} color={isDark ? '#34D399' : '#059669'} />
                    <Text style={[styles.exportBtnText, isDark && { color: '#34D399' }]}>
                      {isExporting ? '...' : strings.settings.exportBackup}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.importBtn, isDark && { backgroundColor: '#1F2937', borderColor: '#374151' }]}
                    onPress={handleImport}
                    disabled={isImporting}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="download-outline" size={18} color={isDark ? '#9CA3AF' : '#475569'} />
                    <Text style={[styles.importBtnText, isDark && { color: '#E5E7EB' }]}>
                      {isImporting ? '...' : strings.settings.importBackup}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* LAYER 5: FULL FAQS */}
            {activeLayer === 'faq' && (
              <View style={styles.faqsContainer}>
                {faqsList.map((faq, index) => {
                  const isExpanded = expandedFaqIndex === index;
                  return (
                    <View
                      key={index}
                      style={[
                        styles.faqCard,
                        { backgroundColor: colors.card, borderColor: colors.cardBorder },
                      ]}
                    >
                      <TouchableOpacity
                        style={styles.faqQuestionRow}
                        onPress={() => setExpandedFaqIndex(isExpanded ? null : index)}
                        activeOpacity={0.7}
                      >
                        <Text style={[styles.faqQuestionText, { color: colors.textPrimary }]}>
                          {faq.question}
                        </Text>
                        <Ionicons
                          name={isExpanded ? 'chevron-up' : 'chevron-down'}
                          size={19}
                          color={colors.textSecondary}
                        />
                      </TouchableOpacity>
                      {isExpanded && (
                        <View style={[styles.faqAnswerContainer, { borderTopColor: colors.cardBorder }]}>
                          <Text style={[styles.faqAnswerText, { color: colors.textSecondary }]}>
                            {faq.answer}
                          </Text>
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            )}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  headerSubtitle: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 40,
    gap: 14,
  },
  proUpgradeCard: {
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 16,
  },
  proHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  proTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  proTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  proPriceTag: {
    backgroundColor: '#10B981',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  proPriceText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  proDesc: {
    fontSize: 12,
    color: '#94A3B8',
    lineHeight: 17,
  },
  proActiveCard: {
    borderRadius: 16,
    padding: 15,
    borderWidth: 1.5,
  },
  proActiveHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  proActiveTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  proActiveTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  proActivePill: {
    backgroundColor: '#10B981',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  proActivePillText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  proActiveDesc: {
    fontSize: 12,
    lineHeight: 17,
  },
  groupCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderBottomWidth: 1,
    gap: 11,
  },
  menuRowLast: {
    borderBottomWidth: 0,
  },
  rowIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
  },
  rowValue: {
    fontSize: 12,
    fontWeight: '600',
    marginRight: 2,
  },
  inlineTestLink: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6366F1',
    marginTop: 2,
  },
  countBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  footerCard: {
    alignItems: 'center',
    paddingVertical: 12,
    gap: 10,
  },
  footerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  appLogoSmall: {
    width: 36,
    height: 36,
    borderRadius: 10,
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  infoSub: {
    fontSize: 11,
    marginTop: 1,
  },
  privacyLinkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  privacyLinkText: {
    fontSize: 12,
    fontWeight: '700',
  },
  layerRoot: {
    flex: 1,
  },
  layerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  layerBackBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  layerTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
  },
  layerScroll: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 14,
  },
  card: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    gap: 8,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 4,
  },
  cardDescription: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 12,
  },
  themePillsRow: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  themePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 9,
  },
  themePillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  proBadgeMini: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  proBadgeMiniText: {
    fontSize: 10,
    fontWeight: '800',
  },
  accentGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  accentCard: {
    width: '48%',
    borderRadius: 14,
    padding: 12,
  },
  accentCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  accentColorCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
  },
  accentName: {
    fontSize: 13,
    fontWeight: '700',
  },
  accentRequirement: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  langGrid: {
    gap: 8,
  },
  langChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
  },
  langFlag: {
    fontSize: 18,
  },
  langText: {
    fontSize: 14,
    fontWeight: '600',
  },
  backupButtonsRow: {
    gap: 10,
  },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 12,
    paddingVertical: 13,
  },
  exportBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#059669',
  },
  importBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingVertical: 13,
  },
  importBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
  },
  faqsContainer: {
    gap: 10,
  },
  faqCard: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  faqQuestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 10,
  },
  faqQuestionText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 20,
  },
  faqAnswerContainer: {
    borderTopWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  faqAnswerText: {
    fontSize: 13,
    lineHeight: 20,
  },
});
