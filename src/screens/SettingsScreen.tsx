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
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, ThemeMode, AccentTheme } from '../context/ThemeContext';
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
  getSavedCurrencyPreference,
  setCurrencyPreference,
  CurrencyPreference,
} from '../services/fiscalManager';

interface FAQItem {
  question: string;
  answer: string;
}

const FAQS: FAQItem[] = [
  {
    question: 'Come calcola le commissioni Vinted?',
    answer:
      'Su Vinted la vendita per il venditore è completamente gratuita (0% di commissioni trattenute). La protezione acquisti (0,70 € fissi + 5% del valore) viene pagata interamente dal compratore al momento del pagamento. Tu incassi il 100% del prezzo fissato.',
  },
  {
    question: 'Quali commissioni trattiene eBay?',
    answer:
      'Per i venditori privati in Italia, eBay applica solitamente una commissione sul valore finale dell\'11,5% più 0,35 € fissi per ordine. L\'app calcola ed evidenzia in rosso queste trattenute mostrandoti il vero guadagno che ti arriverà sul conto.',
  },
  {
    question: 'Chi paga le spese di spedizione?',
    answer:
      'Sulle piattaforme di compravendita come Vinted, Wallapop e Subito (TuttoSubito), le etichette di spedizione sono generate e pagate dal compratore. Se invece offri la spedizione gratuita o vendi con corriere privato, inserisci la spesa nel campo "Spedizione tua" per sottrarla dal profitto.',
  },
  {
    question: 'Dove vengono salvati i miei dati e le foto dei capi?',
    answer:
      'ResellTracker opera con architettura Local-First: tutti i tuoi capi, i prezzi, le foto e lo storico vendite risiedono esclusivamente all\'interno della memoria sicura del tuo smartphone (database SQLite). Nessun dato viene caricato su server esterni o venduto a terzi.',
  },
  {
    question: 'Come posso trasferire i miei dati su un nuovo telefono?',
    answer:
      'Prima di cambiare telefono o disinstallare l\'app, tocca il pulsante "Esporta Backup" qui sotto e salva il file sul tuo Google Drive personale o inviatelo per email. Sul nuovo telefono basterà premere "Ripristina da Backup" per ritrovare tutto in 2 secondi.',
  },
];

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
    name: 'Viola Cyberpunk',
    primary: '#A855F7',
    requiredLevel: 8,
    isProOnly: true,
    badge: '⚡',
  },
];

export const SettingsScreen: React.FC<{
  onDataRestored?: () => void;
  onOpenProModal?: () => void;
  onOpenTutorial?: () => void;
}> = ({ onDataRestored, onOpenProModal, onOpenTutorial }) => {
  const insets = useSafeAreaInsets();
  const { themeMode, setThemeMode, accentTheme, setAccentTheme, colors, isDark } = useTheme();
  const { strings, languageMode, setLanguageMode } = useTranslation();
  const { currencyPreference, setCurrencyPreference } = useCurrency();
  const { showAlert } = useAlert();
  const [expandedFaqIndex, setExpandedFaqIndex] = useState<number | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isPro, setIsPro] = useState<boolean>(() => isProUser());
  const [notificationsActive, setNotificationsActive] = useState<boolean>(() => areNotificationsEnabled());
  const [hapticsActive, setHapticsActive] = useState<boolean>(() => isHapticsEnabled());
  const [fiscalMode, setFiscalModeState] = useState<FiscalSettingMode>(() => getSavedFiscalMode());

  const handleSelectFiscalMode = (mode: FiscalSettingMode) => {
    setFiscalModeState(mode);
    setFiscalMode(mode);
  };

  const handleSelectCurrency = (pref: CurrencyPreference) => {
    setCurrencyPreference(pref);
  };

  const userLevel = useMemo(() => getLevelInfo(getUserXP()), []);
  const currentLevel = userLevel.levelNumber;

  const handleSelectAccent = (theme: typeof VIP_ACCENT_THEMES[number]) => {
    if (theme.id === 'classic') {
      setAccentTheme('classic');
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
            text: strings.inventory.unlockWithProBtn,
            onPress: () => {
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
          .replace('{required}', theme.requiredLevel.toString())
          .replace('{current}', currentLevel.toString()),
        type: 'info',
        buttons: [{ text: strings.common.understood, style: 'cancel' }],
      });
      return;
    }

    setAccentTheme(theme.id);
    showAlert({
      title: strings.settings.themeActivatedTitle,
      message: strings.settings.themeActivatedMsg.replace('{name}', theme.name),
      type: 'success',
      buttons: [{ text: strings.common.success, style: 'cancel' }],
    });
  };

  const handleToggleNotifications = async (val: boolean) => {
    setNotificationsActive(val);
    setNotificationsEnabled(val);
    await scheduleSmartNotifications();
  };

  const handleSendTestNotification = async () => {
    const sent = await sendTestNotification();
    if (sent) {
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

  const toggleFaq = (index: number) => {
    setExpandedFaqIndex(expandedFaqIndex === index ? null : index);
  };

  const handleContactSupport = async () => {
    const supportEmail = 'reselltrackersupport@gmail.com';
    const subject = encodeURIComponent('Supporto ResellTracker v1.0');
    const body = encodeURIComponent(
      'Ciao Team di Assistenza,\n\nTi contatto in merito all\'app ResellTracker per richiedere:\n\n'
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
          message: res.message === 'La condivisione file non è supportata su questo dispositivo.'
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
        // L'utente ha chiuso il picker di sistema senza selezionare file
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

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: Math.max(insets.top, 16) }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.cardBorder }]}>
        <View>
          <Text style={[styles.headerSubtitle, { color: colors.primary }]}>{strings.settings.headerSubtitle}</Text>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>{strings.settings.headerTitle}</Text>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Pro Card for Free users */}
        {!isPro && onOpenProModal && (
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
            <Text style={styles.proDesc}>
              {strings.settings.proCardDesc}
            </Text>
          </TouchableOpacity>
        )}

        {/* Pro Active Status Card for Pro users */}
        {isPro && (
          <View style={[styles.proActiveCard, { backgroundColor: isDark ? '#064E3B' : '#ECFDF5', borderColor: isDark ? '#059669' : '#A7F3D0' }]}>
            <View style={styles.proActiveHeader}>
              <View style={styles.proActiveTitleGroup}>
                <Ionicons name="shield-checkmark" size={20} color="#10B981" />
                <Text style={[styles.proActiveTitle, { color: isDark ? '#A7F3D0' : '#065F46' }]}>
                  {strings.settings.proActiveTitle}
                </Text>
              </View>
              <View style={styles.proActiveBadge}>
                <Text style={styles.proActiveBadgeText}>PRO ✨</Text>
              </View>
            </View>
            <Text style={[styles.proActiveDesc, { color: isDark ? '#D1FAE5' : '#047857' }]}>
              {strings.settings.proActiveDesc}
            </Text>

            <TouchableOpacity
              style={[styles.manageSubscriptionBtn, { borderColor: isDark ? 'rgba(52, 211, 153, 0.3)' : 'rgba(16, 185, 129, 0.3)' }]}
              onPress={() => Linking.openURL('https://play.google.com/store/account/subscriptions')}
              activeOpacity={0.7}
            >
              <Text style={[styles.manageSubscriptionText, { color: isDark ? '#6EE7B7' : '#059669' }]}>
                {strings.settings.manageSubscription}
              </Text>
              <Ionicons name="open-outline" size={12} color={isDark ? '#6EE7B7' : '#059669'} />
            </TouchableOpacity>
          </View>
        )}

        {/* Language Selector Card */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          <View style={styles.cardHeaderRow}>
            <Ionicons name="globe-outline" size={20} color={colors.primary} />
            <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>{strings.settings.languageTitle}</Text>
          </View>
          <Text style={[styles.cardDescription, { color: colors.textSecondary }]}>
            {strings.settings.languageDesc}
          </Text>

          <View style={styles.langGrid}>
            {[
              { id: 'system', label: strings.settings.langSystem, flag: '🌐' },
              { id: 'it', label: strings.settings.langIt, flag: '🇮🇹' },
              { id: 'en', label: strings.settings.langEn, flag: '🇬🇧' },
              { id: 'fr', label: strings.settings.langFr, flag: '🇫🇷' },
              { id: 'es', label: strings.settings.langEs, flag: '🇪🇸' },
              { id: 'de', label: strings.settings.langDe, flag: '🇩🇪' },
            ].map((item) => {
              const isSelected = languageMode === item.id;
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.langChip,
                    {
                      backgroundColor: isDark ? '#111827' : '#F1F5F9',
                      borderColor: isSelected ? colors.primary : (isDark ? '#1F2937' : '#E2E8F0'),
                    },
                    isSelected && {
                      backgroundColor: isDark ? '#1E1B4B' : '#EEF2FF',
                      borderWidth: 1.5,
                    },
                  ]}
                  onPress={() => setLanguageMode(item.id as LanguageMode)}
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

        {/* Theme Selector Card */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          <View style={styles.cardHeaderRow}>
            <Ionicons name={isDark ? 'moon' : 'sunny'} size={20} color={colors.primary} />
            <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>{strings.settings.themeTitle}</Text>
          </View>
          <Text style={[styles.cardDescription, { color: colors.textSecondary }]}>
            {strings.settings.themeDesc}
          </Text>

          <View style={[styles.themePillsRow, { backgroundColor: isDark ? '#111827' : '#F1F5F9' }]}>
            {(['light', 'dark', 'system'] as const).map((mode) => {
              const isSelected = themeMode === mode;
              const label = mode === 'light' ? strings.settings.themeLight : mode === 'dark' ? strings.settings.themeDark : strings.settings.themeSystem;
              const iconName = mode === 'light' ? 'sunny' : mode === 'dark' ? 'moon' : 'phone-portrait';
              return (
                <TouchableOpacity
                  key={mode}
                  style={[
                    styles.themePill,
                    isSelected && { backgroundColor: colors.card, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 3, elevation: 2 },
                  ]}
                  onPress={() => setThemeMode(mode)}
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

        {/* Haptic Feedback / Vibration Toggle Card */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          <View style={styles.cardHeaderRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <Ionicons name="phone-portrait-outline" size={20} color={colors.primary} />
              <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>{strings.settings.hapticsTitle}</Text>
            </View>
            <Switch
              value={hapticsActive}
              onValueChange={(val) => {
                setHapticsActive(val);
                setHapticsEnabled(val);
                if (val) {
                  triggerHaptic(12);
                }
              }}
              trackColor={{ false: isDark ? '#374151' : '#CBD5E1', true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>
          <Text style={[styles.cardDescription, { color: colors.textSecondary, marginBottom: 0 }]}>
            {strings.settings.hapticsDesc}
          </Text>
        </View>

        {/* VIP Themes Card (Pro Level Perks) */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          <View style={styles.cardHeaderRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <Ionicons name="color-palette" size={20} color="#F59E0B" />
              <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>{strings.settings.vipThemesTitle}</Text>
            </View>
            <View style={[styles.proBadgeMini, { backgroundColor: isPro ? (isDark ? '#064E3B' : '#D1FAE5') : (isDark ? '#451A03' : '#FEF3C7') }]}>
              <Text style={[styles.proBadgeMiniText, { color: isPro ? '#059669' : '#D97706' }]}>
                {isPro ? strings.settings.vipThemesProBadge : strings.settings.vipThemesLockedBadge}
              </Text>
            </View>
          </View>
          <Text style={[styles.cardDescription, { color: colors.textSecondary }]}>
            {isPro
              ? strings.settings.vipThemesDescPro
              : strings.settings.vipThemesDescFree}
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

        {/* Fiscal Regime Monitor Card */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          <View style={styles.cardHeaderRow}>
            <Ionicons name="document-text-outline" size={20} color={colors.primary} />
            <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>{strings.settings.fiscalRegimeTitle}</Text>
          </View>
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
                      borderColor: isSelected ? colors.primary : (isDark ? '#1F2937' : '#E2E8F0'),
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

        {/* Currency Preference Card */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          <View style={styles.cardHeaderRow}>
            <Ionicons name="cash-outline" size={20} color={colors.primary} />
            <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>{strings.settings.currencyTitle}</Text>
          </View>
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
                    isSelected && { backgroundColor: colors.card, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 3, elevation: 2 },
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

        {/* Smart Notifications Card */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          <View style={styles.cardHeaderRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <Ionicons name="notifications-outline" size={20} color="#6366F1" />
              <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>{strings.settings.notificationsTitle}</Text>
            </View>
            <Switch
              value={notificationsActive}
              onValueChange={handleToggleNotifications}
              trackColor={{ false: '#94A3B8', true: '#6366F1' }}
              thumbColor="#FFFFFF"
            />
          </View>
          <Text style={[styles.cardDescription, { color: colors.textSecondary }]}>
            {strings.settings.notificationsDesc}
          </Text>

          {notificationsActive && (
            <TouchableOpacity
              style={[styles.testNotificationBtn, { borderColor: isDark ? '#312E81' : '#EEF2FF', backgroundColor: isDark ? '#1E1B4B' : '#F8FAFC' }]}
              onPress={handleSendTestNotification}
              activeOpacity={0.7}
            >
              <Ionicons name="paper-plane-outline" size={15} color="#6366F1" />
              <Text style={styles.testNotificationBtnText}>{strings.settings.sendTestNotif}</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Support Card */}
        <View style={[styles.supportCard, isDark && { backgroundColor: '#1E1B4B', borderColor: '#312E81' }]}>
          <View style={styles.supportHeader}>
            <View style={[styles.supportIconWrap, isDark && { backgroundColor: '#312E81' }]}>
              <Ionicons name="chatbubbles" size={24} color={isDark ? '#A5B4FC' : '#6366F1'} />
            </View>
            <View style={styles.supportTitleWrap}>
              <Text style={[styles.supportTitle, isDark && { color: '#E0E7FF' }]}>{strings.settings.needHelpTitle}</Text>
              <Text style={[styles.supportSubtitle, isDark && { color: '#C7D2FE' }]}>
                {strings.settings.needHelpSub}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.supportBtn, isDark && { backgroundColor: '#6366F1' }]}
            onPress={handleContactSupport}
            activeOpacity={0.8}
          >
            <Ionicons name="mail-outline" size={18} color="#FFFFFF" />
            <Text style={styles.supportBtnText}>{strings.settings.contactSupportBtn}</Text>
          </TouchableOpacity>

          <Text style={[styles.supportEmailText, isDark && { color: '#A5B4FC' }]}>
            Email: <Text style={styles.supportEmailBold}>reselltrackersupport@gmail.com</Text>
          </Text>
        </View>

        {/* Tutorial & Walkthrough Card */}
        {onOpenTutorial && (
          <TouchableOpacity
            style={[styles.card, styles.tutorialCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
            onPress={onOpenTutorial}
            activeOpacity={0.8}
          >
            <View style={styles.tutorialRow}>
              <View style={[styles.tutorialIconWrap, { backgroundColor: isDark ? '#1E1B4B' : '#EEF2FF' }]}>
                <Ionicons name="sparkles" size={20} color="#6366F1" />
              </View>
              <View style={styles.tutorialTextGroup}>
                <Text style={[styles.tutorialTitle, { color: colors.textPrimary }]}>
                  {strings.settings.tutorialCardTitle}
                </Text>
                <Text style={[styles.tutorialSubtitle, { color: colors.textSecondary }]}>
                  {strings.settings.tutorialCardSub}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </View>
          </TouchableOpacity>
        )}

        {/* Backup & Restore Card */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          <View style={styles.cardHeaderRow}>
            <Ionicons name="cloud-done-outline" size={22} color="#059669" />
            <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>{strings.settings.backupTitle}</Text>
          </View>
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

        {/* FAQs Accordion */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionHeading, { color: colors.textSecondary }]}>{strings.settings.faqHeading}</Text>
        </View>

        <View style={styles.faqsContainer}>
          {(strings.settings.faqs || FAQS).map((faq, index) => {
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
                  onPress={() => toggleFaq(index)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.faqQuestionText, { color: colors.textPrimary }]}>
                    {faq.question}
                  </Text>
                  <Ionicons
                    name={isExpanded ? 'chevron-up' : 'chevron-down'}
                    size={20}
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

        {/* App Info & Privacy */}
        <View style={styles.infoCard}>
          <Image
            source={require('../../assets/icon.png')}
            style={styles.appLogo}
            resizeMode="cover"
          />
          <Text style={[styles.infoTitle, { color: colors.textPrimary }]}>
            ResellTracker v{require('../../app.json')?.expo?.version || '1.3.15'}
          </Text>
          <Text style={[styles.infoSub, { color: colors.textMuted }]}>
            Progettata per venditori indipendenti su Vinted, eBay, Wallapop e Subito.
          </Text>
          <Text style={[styles.disclaimerText, { color: colors.textMuted }]}>
            Disclaimer: ResellTracker è uno strumento indipendente. Vinted, eBay, Wallapop, Subito e Depop sono marchi registrati dei rispettivi proprietari e non sono affiliati a questa applicazione.
          </Text>
          <View style={[styles.privacyBadge, isDark && { backgroundColor: '#064E3B', borderColor: '#047857' }]}>
            <Ionicons name="shield-checkmark" size={16} color={isDark ? '#34D399' : '#059669'} />
            <Text style={[styles.privacyBadgeText, isDark && { color: '#D1FAE5' }]}>
              100% Riservata • Zero Server • Offline First
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.privacyLinkButton, { borderColor: isDark ? '#334155' : '#E2E8F0' }]}
            onPress={() => Linking.openURL('https://amentadavide6-sudo.github.io/resell-tracker/')}
            activeOpacity={0.7}
          >
            <Ionicons name="shield-outline" size={14} color={colors.primary} />
            <Text style={[styles.privacyLinkText, { color: colors.primary }]}>
              Informativa sulla Privacy online
            </Text>
            <Ionicons name="open-outline" size={12} color={colors.primary} />
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    borderBottomWidth: 1,
  },
  headerSubtitle: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 110,
    gap: 14,
  },
  proUpgradeCard: {
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#0F172A',
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 3,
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
    lineHeight: 16,
  },
  proActiveCard: {
    borderRadius: 14,
    padding: 16,
    borderWidth: 1.5,
    marginBottom: 14,
    shadowColor: '#10B981',
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 2,
  },
  proActiveHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  proActiveTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  proActiveTitle: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  proActiveBadge: {
    backgroundColor: '#10B981',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  proActiveBadgeText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  proActiveDesc: {
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 12,
  },
  manageSubscriptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
  },
  manageSubscriptionText: {
    fontSize: 12,
    fontWeight: '700',
  },
  card: {
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  cardDescription: {
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 12,
  },
  themePillsRow: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 10,
    gap: 4,
  },
  themePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 8,
  },
  themePillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  supportCard: {
    backgroundColor: '#EEF2FF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  supportHeader: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  supportIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  supportTitleWrap: {
    flex: 1,
  },
  supportTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#312E81',
  },
  supportSubtitle: {
    fontSize: 12,
    color: '#4F46E5',
    marginTop: 2,
    lineHeight: 16,
  },
  supportBtn: {
    backgroundColor: '#4F46E5',
    borderRadius: 12,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  tutorialCard: {
    padding: 14,
  },
  tutorialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  tutorialIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tutorialTextGroup: {
    flex: 1,
  },
  tutorialTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  tutorialSubtitle: {
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  supportBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  supportEmailText: {
    fontSize: 11,
    color: '#6366F1',
    textAlign: 'center',
    marginTop: 8,
  },
  supportEmailBold: {
    fontWeight: '700',
  },
  backupButtonsRow: {
    flexDirection: 'column',
    gap: 10,
  },
  exportBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  exportBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#059669',
  },
  importBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  importBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
  },
  sectionHeader: {
    marginTop: 4,
  },
  sectionHeading: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  faqsContainer: {
    gap: 8,
  },
  faqCard: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  faqQuestionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
  },
  faqQuestionText: {
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
    marginRight: 8,
  },
  faqAnswerContainer: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    borderTopWidth: 1,
  },
  faqAnswerText: {
    fontSize: 12,
    lineHeight: 18,
  },
  infoCard: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  appLogo: {
    width: 52,
    height: 52,
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.25)',
  },
  infoTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  infoSub: {
    fontSize: 11,
    textAlign: 'center',
    marginTop: 2,
  },
  disclaimerText: {
    fontSize: 10,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 14,
    opacity: 0.8,
  },
  privacyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    backgroundColor: '#F0FDF4',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#DCFCE7',
  },
  privacyBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#166534',
  },
  privacyLinkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  privacyLinkText: {
    fontSize: 11,
    fontWeight: '600',
  },
  testNotificationBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 8,
  },
  testNotificationBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6366F1',
  },
  langGrid: {
    gap: 8,
    marginTop: 6,
  },
  langChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
  },
  langFlag: {
    fontSize: 18,
  },
  langText: {
    fontSize: 13,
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
    marginTop: 12,
  },
  accentCard: {
    width: '48%',
    borderRadius: 12,
    padding: 12,
  },
  accentCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  accentColorCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  accentName: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 2,
  },
  accentRequirement: {
    fontSize: 10,
    fontWeight: '600',
  },
});
