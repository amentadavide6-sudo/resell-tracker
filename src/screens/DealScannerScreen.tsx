import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  Linking,
  Share,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { useTranslation } from '../i18n';
import { useCurrency } from '../context/CurrencyContext';
import { useAlert } from '../context/AlertContext';
import {
  ItemCategoryId,
  ItemConditionId,
  suggestBrands,
} from '../data/brandDatabase';
import {
  canRunDealScan,
  DealEvaluation,
  DealHistoryEntry,
  evaluateDeal,
  GeneratedListingVariant,
  generateSmartListings,
  getLiveCompLinks,
  getRecentDealHistory,
  getRemainingFreeScans,
  incrementDailyScanCount,
  saveDealToHistory,
} from '../services/dealEvaluator';
import { insertInventoryItem } from '../services/db';
import { canAddMoreItems, isProUser } from '../services/proManager';
import { addXP } from '../services/gamification';
import { PlatformId } from '../types';
import { BarcodeScannerModal } from '../components/BarcodeScannerModal';
import { BarcodeLookupResult } from '../services/barcodeLookup';
import { triggerHaptic } from '../services/haptics';

interface DealScannerScreenProps {
  proRefreshKey: number;
  onOpenProModal: () => void;
  onItemSaved: () => void;
}

const PLATFORMS: { id: PlatformId; name: string; color: string }[] = [
  { id: 'vinted', name: 'Vinted', color: '#09B1BA' },
  { id: 'ebay', name: 'eBay', color: '#E53238' },
  { id: 'depop', name: 'Depop', color: '#FF2300' },
  { id: 'wallapop', name: 'Wallapop', color: '#13C1AC' },
  { id: 'subito', name: 'Subito', color: '#F53D2D' },
  { id: 'poshmark', name: 'Poshmark', color: '#822433' },
  { id: 'mercari', name: 'Mercari', color: '#4DC9F6' },
];

export const DealScannerScreen: React.FC<DealScannerScreenProps> = ({
  proRefreshKey,
  onOpenProModal,
  onItemSaved,
}) => {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const { strings, language, t } = useTranslation();
  const { currencySymbol: symbol, currencyCode, formatCurrency: formatPrice } = useCurrency();
  const { showAlert } = useAlert();

  const ds = strings.dealScanner;

  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [brandQuery, setBrandQuery] = useState<string>('');
  const [modelDetail, setModelDetail] = useState<string>('');
  const [category, setCategory] = useState<ItemCategoryId>('jacket');
  const [condition, setCondition] = useState<ItemConditionId>('good');
  const [askingPriceStr, setAskingPriceStr] = useState<string>('');
  const [resaleOverrideStr, setResaleOverrideStr] = useState<string>('');
  const [priceVerified, setPriceVerified] = useState<boolean>(false);
  const [size, setSize] = useState<string>('');
  const [color, setColor] = useState<string>('');
  const [platformId, setPlatformId] = useState<PlatformId>('vinted');

  const [analyzing, setAnalyzing] = useState<boolean>(false);
  const [evaluation, setEvaluation] = useState<DealEvaluation | null>(null);
  const [listings, setListings] = useState<GeneratedListingVariant[]>([]);
  const [activeListingTab, setActiveListingTab] = useState<'vinted' | 'ebay' | 'hype'>('vinted');
  const [isPro, setIsPro] = useState<boolean>(() => isProUser());
  const [remainingScans, setRemainingScans] = useState<number>(() => getRemainingFreeScans());
  const [history, setHistory] = useState<DealHistoryEntry[]>(() => getRecentDealHistory());
  const [barcodeModalVisible, setBarcodeModalVisible] = useState<boolean>(false);
  const [recognizedItem, setRecognizedItem] = useState<BarcodeLookupResult | null>(null);
  const [showOptionalDetails, setShowOptionalDetails] = useState<boolean>(false);

  const scrollRef = useRef<any>(null);
  const pulseAnim = useRef(new Animated.Value(0)).current;
  const resultFadeAnim = useRef(new Animated.Value(0)).current;
  // Tracks last scanned item signature so tweaking cost/platform/price doesn't burn extra free scans
  const lastScannedSigRef = useRef<string | null>(null);

  useEffect(() => {
    setIsPro(isProUser());
    setRemainingScans(getRemainingFreeScans());
  }, [proRefreshKey]);

  const categories: { id: ItemCategoryId; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { id: 'jacket', label: ds.catJacket, icon: 'shirt-outline' },
    { id: 'hoodie', label: ds.catHoodie, icon: 'body-outline' },
    { id: 'sneakers', label: ds.catSneakers, icon: 'footsteps-outline' },
    { id: 'jeans', label: ds.catJeans, icon: 'cut-outline' },
    { id: 'bag', label: ds.catBag, icon: 'bag-handle-outline' },
    { id: 'tshirt', label: ds.catTshirt, icon: 'pricetag-outline' },
    { id: 'knitwear', label: ds.catKnitwear, icon: 'layers-outline' },
    { id: 'accessory', label: ds.catAccessory, icon: 'watch-outline' },
    { id: 'tech', label: ds.catTech, icon: 'game-controller-outline' },
    { id: 'books', label: ds.catBooks, icon: 'book-outline' },
  ];

  const conditions: { id: ItemConditionId; label: string }[] = [
    { id: 'nwt', label: ds.condNwt },
    { id: 'like_new', label: ds.condLikeNew },
    { id: 'good', label: ds.condGood },
    { id: 'vintage', label: ds.condVintage },
  ];

  const brandSuggestions = useMemo(() => suggestBrands(brandQuery, 6), [brandQuery]);

  const activeCategoryLabel =
    categories.find((c) => c.id === category)?.label || ds.catJacket;

  const handleReset = () => {
    setPhotoUri(null);
    setBrandQuery('');
    setModelDetail('');
    setAskingPriceStr('');
    setResaleOverrideStr('');
    setPriceVerified(false);
    setSize('');
    setColor('');
    setEvaluation(null);
    setListings([]);
    setRecognizedItem(null);
    lastScannedSigRef.current = null;
    triggerHaptic(10);
  };

  const pickImage = async (fromCamera: boolean) => {
    try {
      const perm = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!perm.granted) {
        showAlert({
          title: strings.common.attention,
          message: ds.photoSubtitle,
          icon: 'camera-outline',
          iconColor: '#F59E0B',
          iconBgColor: isDark ? 'rgba(245,158,11,0.2)' : '#FFFBEB',
          buttons: [
            { text: strings.tabs.settings, onPress: () => Linking.openSettings() },
            { text: strings.common.cancel, style: 'cancel' },
          ],
        });
        return;
      }

      const result = fromCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [4, 5],
            quality: 0.75,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [4, 5],
            quality: 0.75,
          });

      if (!result.canceled && result.assets && result.assets[0]?.uri) {
        setPhotoUri(result.assets[0].uri);
        triggerHaptic(15);
      }
    } catch {
      // Ignore user cancel gracefully
    }
  };

  const runInstantRecalc = (overridePrice: number) => {
    const safePrice = Math.max(2, Math.round(overridePrice));
    setResaleOverrideStr(String(safePrice));
    setPriceVerified(true);
    const parsedCost = parseFloat(askingPriceStr.replace(',', '.')) || 0;
    const input = {
      brandQuery: brandQuery.trim() || 'Vintage',
      modelDetail: modelDetail.trim(),
      category,
      condition,
      purchaseCost: parsedCost,
      platformId,
      size: size.trim(),
      color: color.trim(),
      customResalePrice: safePrice,
      currencyCode,
    };
    const nextEval = evaluateDeal(input);
    setEvaluation(nextEval);
    setListings(generateSmartListings(input, nextEval, language));
    triggerHaptic(8);
  };

  const handleAnalyze = () => {
    const itemSig = `${brandQuery.trim().toLowerCase()}|${modelDetail.trim().toLowerCase()}|${category}`;
    const isSameItemRecheck = lastScannedSigRef.current === itemSig;

    if (!isSameItemRecheck && !canRunDealScan()) {
      showAlert({
        title: ds.limitReachedTitle,
        message: ds.limitReachedMsg,
        icon: 'sparkles',
        iconColor: '#6366F1',
        iconBgColor: isDark ? 'rgba(99,102,241,0.2)' : '#EEF2FF',
        buttons: [
          { text: ds.unlockProBtn, onPress: onOpenProModal },
          { text: strings.common.cancel, style: 'cancel' },
        ],
      });
      return;
    }

    const parsedCost = parseFloat(askingPriceStr.replace(',', '.')) || 0;
    const parsedOverride = parseFloat(resaleOverrideStr.replace(',', '.')) || 0;

    triggerHaptic(18);
    setAnalyzing(true);
    resultFadeAnim.setValue(0);

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 280,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 280,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    pulseLoop.start();

    setTimeout(() => {
      pulseLoop.stop();
      pulseAnim.setValue(0);

      const input = {
        brandQuery: brandQuery.trim() || 'Vintage',
        modelDetail: modelDetail.trim(),
        category,
        condition,
        purchaseCost: parsedCost,
        platformId,
        size: size.trim(),
        color: color.trim(),
        customResalePrice: parsedOverride > 0 ? parsedOverride : undefined,
        currencyCode,
      };

      const evalResult = evaluateDeal(input);
      const generated = generateSmartListings(input, evalResult, language);
      setPriceVerified(parsedOverride > 0);

      if (!isProUser() && !isSameItemRecheck) {
        incrementDailyScanCount();
        setRemainingScans(getRemainingFreeScans());
      }
      lastScannedSigRef.current = itemSig;

      const updatedHistory = saveDealToHistory({
        brandQuery: input.brandQuery,
        modelDetail: input.modelDetail,
        category,
        condition,
        purchaseCost: parsedCost,
        recommendedPrice: evalResult.recommendedPrice,
        netProfit: evalResult.netProfit,
        score: evalResult.score,
        verdict: evalResult.verdict,
        platformId,
      });
      setHistory(updatedHistory);

      setEvaluation(evalResult);
      setListings(generated);
      setAnalyzing(false);

      Animated.timing(resultFadeAnim, {
        toValue: 1,
        duration: 360,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();

      setTimeout(() => {
        scrollRef.current?.scrollTo({ y: 490, animated: true });
      }, 120);
    }, 420);
  };

  const handleBarcodeResult = (res: BarcodeLookupResult) => {
    setBarcodeModalVisible(false);
    setRecognizedItem(res.found ? res : null);
    setBrandQuery(res.brand);
    setModelDetail(res.modelDetail);
    setCategory(res.category);
    if (res.imageUrl && !photoUri) {
      setPhotoUri(res.imageUrl);
    }
    const overridePrice = res.estimatedPrice && res.estimatedPrice > 0 ? res.estimatedPrice : undefined;
    setResaleOverrideStr(overridePrice ? String(overridePrice) : '');
    setPriceVerified(Boolean(res.priceIsVerified));

    const parsedCost = parseFloat(askingPriceStr.replace(',', '.')) || 0;
    const input = {
      brandQuery: res.brand,
      modelDetail: res.modelDetail,
      category: res.category,
      condition,
      purchaseCost: parsedCost,
      platformId,
      size: size.trim(),
      color: color.trim(),
      customResalePrice: overridePrice,
      currencyCode,
    };

    const evalResult = evaluateDeal(input);
    const generated = generateSmartListings(input, evalResult, language);
    lastScannedSigRef.current = `${res.brand.toLowerCase()}|${res.modelDetail.toLowerCase()}|${res.category}`;

    const updatedHistory = saveDealToHistory({
      brandQuery: res.found ? res.title : res.barcode,
      modelDetail: res.modelDetail,
      category: res.category,
      condition,
      purchaseCost: parsedCost,
      recommendedPrice: evalResult.recommendedPrice,
      netProfit: evalResult.netProfit,
      score: evalResult.score,
      verdict: evalResult.verdict,
      platformId,
    });
    setHistory(updatedHistory);
    setEvaluation(evalResult);
    setListings(generated);
    resultFadeAnim.setValue(1);

    if (!res.found) {
      showAlert({
        title: ds.barcodeTitle,
        message: t('dealScanner.barcodeNotFoundMsg', { code: res.barcode }),
        icon: 'barcode-outline',
        iconColor: '#6366F1',
        iconBgColor: isDark ? 'rgba(99,102,241,0.2)' : '#EEF2FF',
        buttons: [{ text: strings.common.understood }],
      });
    }

    setTimeout(() => {
      scrollRef.current?.scrollTo({ y: 490, animated: true });
    }, 150);
  };

  const handleLoadHistoryEntry = (entry: DealHistoryEntry) => {
    setBrandQuery(entry.brandQuery);
    setModelDetail(entry.modelDetail || '');
    setCategory(entry.category);
    setCondition(entry.condition);
    setAskingPriceStr(String(entry.purchaseCost));
    setResaleOverrideStr('');
    setPlatformId(entry.platformId);
    const input = {
      brandQuery: entry.brandQuery,
      modelDetail: entry.modelDetail,
      category: entry.category,
      condition: entry.condition,
      purchaseCost: entry.purchaseCost,
      platformId: entry.platformId,
      currencyCode,
    };
    const evalResult = evaluateDeal(input);
    lastScannedSigRef.current = `${entry.brandQuery.toLowerCase()}|${(entry.modelDetail || '').toLowerCase()}|${entry.category}`;
    setEvaluation(evalResult);
    setListings(generateSmartListings(input, evalResult, language));
    resultFadeAnim.setValue(1);
    triggerHaptic(10);
  };

  const activeListing =
    listings.find((l) => l.id === activeListingTab) || listings[0] || null;

  const handleShareListing = async () => {
    if (!activeListing) return;
    const fullText = `${activeListing.title}\n\n${activeListing.description}\n\n${activeListing.hashtags}`;
    try {
      await Share.share({
        title: activeListing.title,
        message: fullText,
      });
    } catch {
      // User dismissed share sheet
    }
  };

  const handleSaveToInventory = () => {
    if (!evaluation) return;

    if (!canAddMoreItems()) {
      onOpenProModal();
      return;
    }

    const parsedCost = parseFloat(askingPriceStr.replace(',', '.')) || 0;
    const titleToSave =
      activeListing?.title ||
      [brandQuery.trim() || 'Item', modelDetail.trim(), activeCategoryLabel]
        .filter(Boolean)
        .join(' ');

    insertInventoryItem({
      title: titleToSave,
      platformId,
      platforms: [platformId],
      quantity: 1,
      purchaseCost: parsedCost,
      targetSellingPrice: evaluation.recommendedPrice,
      sellerShippingCost: 0,
      packagingCost: 0.5,
      status: 'listed',
      photoUri: photoUri || undefined,
      notes: activeListing
        ? `${activeListing.description}\n\n${activeListing.hashtags}`
        : undefined,
      createdAt: new Date().toISOString(),
    });

    addXP(20);
    triggerHaptic(25);
    onItemSaved();
  };

  const verdictStyle = useMemo(() => {
    if (!evaluation) {
      return { bg: '#10B981', softBg: 'rgba(16,185,129,0.14)', label: ds.verdictBuy, icon: 'checkmark-circle' as const };
    }
    if (evaluation.verdict === 'buy') {
      return {
        bg: '#10B981',
        softBg: isDark ? 'rgba(16,185,129,0.16)' : '#ECFDF5',
        label: ds.verdictBuy,
        icon: 'checkmark-circle' as const,
      };
    }
    if (evaluation.verdict === 'negotiate') {
      return {
        bg: '#F59E0B',
        softBg: isDark ? 'rgba(245,158,11,0.16)' : '#FFFBEB',
        label: ds.verdictNegotiate,
        icon: 'swap-horizontal' as const,
      };
    }
    return {
      bg: '#EF4444',
      softBg: isDark ? 'rgba(239,68,68,0.16)' : '#FEF2F2',
      label: ds.verdictPass,
      icon: 'close-circle' as const,
    };
  }, [evaluation, isDark, ds]);

  const compLinks = useMemo(
    () =>
      getLiveCompLinks(
        recognizedItem?.barcode ? recognizedItem.barcode : brandQuery,
        recognizedItem?.barcode ? '' : modelDetail,
        recognizedItem?.barcode ? '' : activeCategoryLabel,
        language,
        currencyCode
      ),
    [recognizedItem, brandQuery, modelDetail, activeCategoryLabel, language, currencyCode]
  );

  const sellSpeedLabel =
    evaluation?.sellSpeed === 'fast'
      ? ds.sellSpeedFast
      : evaluation?.sellSpeed === 'slow'
      ? ds.sellSpeedSlow
      : ds.sellSpeedMedium;

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: Math.max(insets.top, 16) + 8, paddingBottom: 32 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.eyebrow, { color: colors.primary }]}>{ds.headerEyebrow}</Text>
            <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
              {ds.headerTitle}
            </Text>
          </View>

          <View style={styles.headerRight}>
            {(brandQuery.length > 0 || evaluation !== null || photoUri !== null) && (
              <TouchableOpacity
                style={[
                  styles.resetIconBtn,
                  { backgroundColor: colors.card, borderColor: colors.cardBorder },
                ]}
                onPress={handleReset}
                activeOpacity={0.75}
              >
                <Ionicons name="refresh-outline" size={17} color={colors.textSecondary} />
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[
                styles.quotaBadge,
                {
                  backgroundColor: isPro
                    ? isDark
                      ? 'rgba(16,185,129,0.18)'
                      : '#ECFDF5'
                    : isDark
                    ? 'rgba(99,102,241,0.2)'
                    : '#EEF2FF',
                  borderColor: isPro ? '#10B981' : '#6366F1',
                },
              ]}
              onPress={() => {
                if (!isPro) onOpenProModal();
              }}
              activeOpacity={0.8}
            >
              <Ionicons
                name={isPro ? 'sparkles' : 'flash'}
                size={13}
                color={isPro ? '#10B981' : isDark ? '#A5B4FC' : '#4F46E5'}
              />
              <Text
                style={[
                  styles.quotaText,
                  { color: isPro ? '#10B981' : isDark ? '#A5B4FC' : '#4F46E5' },
                ]}
              >
                {isPro ? ds.proUnlimited : t('dealScanner.scansLeft', { count: remainingScans })}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Recent Scans Quick Strip (when user has history) */}
        {history.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.historyRow}
          >
            {history.map((item) => {
              const dotColor =
                item.verdict === 'buy'
                  ? '#10B981'
                  : item.verdict === 'negotiate'
                  ? '#F59E0B'
                  : '#EF4444';
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.historyChip,
                    { backgroundColor: colors.card, borderColor: colors.cardBorder },
                  ]}
                  onPress={() => handleLoadHistoryEntry(item)}
                  activeOpacity={0.75}
                >
                  <View style={[styles.dot, { backgroundColor: dotColor }]} />
                  <Text
                    style={[styles.historyText, { color: colors.textPrimary }]}
                    numberOfLines={1}
                  >
                    {item.brandQuery}
                  </Text>
                  <Text style={[styles.historyProfit, { color: dotColor }]}>
                    {item.netProfit >= 0 ? '+' : ''}
                    {formatPrice(item.netProfit)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* Photo Capture Hero Card */}
        <View
          style={[
            styles.photoCard,
            {
              backgroundColor: colors.card,
              borderColor: colors.cardBorder,
            },
          ]}
        >
          {photoUri ? (
            <View style={styles.photoPreviewRow}>
              <Image source={{ uri: photoUri }} style={styles.photoThumb} />
              <View style={styles.photoPreviewInfo}>
                <Text style={[styles.photoTitle, { color: colors.textPrimary }]}>
                  {brandQuery.trim() || ds.photoTitle}
                </Text>
                <Text style={[styles.photoSub, { color: colors.textMuted }]} numberOfLines={2}>
                  {ds.photoSubtitle}
                </Text>
                <View style={styles.photoBtnRow}>
                  <TouchableOpacity
                    style={[
                      styles.smallPhotoBtn,
                      { backgroundColor: isDark ? '#1E293B' : '#F1F5F9' },
                    ]}
                    onPress={() => pickImage(true)}
                  >
                    <Ionicons name="camera-outline" size={14} color={colors.primary} />
                    <Text style={[styles.smallPhotoBtnText, { color: colors.textPrimary }]}>
                      {ds.changePhoto}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.iconOnlyBtn,
                      { backgroundColor: isDark ? '#1E293B' : '#FEF2F2' },
                    ]}
                    onPress={() => setPhotoUri(null)}
                  >
                    <Ionicons name="trash-outline" size={15} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ) : (
            <View style={styles.photoEmptyRow}>
              <View
                style={[
                  styles.photoIconCircle,
                  { backgroundColor: isDark ? 'rgba(99,102,241,0.18)' : '#EEF2FF' },
                ]}
              >
                <Ionicons name="scan-outline" size={26} color="#6366F1" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.photoTitle, { color: colors.textPrimary }]}>
                  {ds.photoTitle}
                </Text>
                <Text style={[styles.photoSub, { color: colors.textMuted }]}>
                  {ds.photoSubtitle}
                </Text>
                <View style={styles.photoBtnRow}>
                  <TouchableOpacity
                    style={[styles.primaryPhotoBtn, { backgroundColor: '#10B981' }]}
                    onPress={() => setBarcodeModalVisible(true)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="barcode-outline" size={15} color="#FFFFFF" />
                    <Text style={styles.primaryPhotoBtnText}>{ds.scanBarcodeBtn}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.primaryPhotoBtn, { backgroundColor: '#6366F1' }]}
                    onPress={() => pickImage(true)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="camera" size={14} color="#FFFFFF" />
                    <Text style={styles.primaryPhotoBtnText}>{ds.takePhoto}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.smallPhotoBtn,
                      { backgroundColor: isDark ? '#1E293B' : '#F1F5F9' },
                    ]}
                    onPress={() => pickImage(false)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="images-outline" size={14} color={colors.textPrimary} />
                    <Text style={[styles.smallPhotoBtnText, { color: colors.textPrimary }]}>
                      {ds.pickGallery}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
        </View>

        {/* Input Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.cardBorder },
          ]}
        >
          {/* Brand & Model */}
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
            {ds.brandLabel}
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                borderColor: colors.cardBorder,
                color: colors.textPrimary,
              },
            ]}
            placeholder={ds.brandPlaceholder}
            placeholderTextColor={colors.textMuted}
            value={brandQuery}
            onChangeText={setBrandQuery}
            returnKeyType="next"
          />

          {/* Smart Brand Chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {brandSuggestions.map((b) => {
              const selected = brandQuery.trim().toLowerCase() === b.name.toLowerCase();
              return (
                <TouchableOpacity
                  key={b.name}
                  style={[
                    styles.brandChip,
                    {
                      backgroundColor: selected
                        ? '#6366F1'
                        : isDark
                        ? '#1E293B'
                        : '#F1F5F9',
                    },
                  ]}
                  onPress={() => {
                    setBrandQuery(b.name);
                    triggerHaptic(8);
                  }}
                >
                  <Text
                    style={[
                      styles.brandChipText,
                      { color: selected ? '#FFFFFF' : colors.textSecondary },
                    ]}
                  >
                    {b.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Category Selector */}
          <Text style={[styles.sectionLabel, { color: colors.textSecondary, marginTop: 12 }]}>
            {ds.categoryLabel}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {categories.map((cat) => {
              const active = category === cat.id;
              return (
                <TouchableOpacity
                  key={cat.id}
                  style={[
                    styles.catChip,
                    {
                      backgroundColor: active
                        ? isDark
                          ? 'rgba(99,102,241,0.25)'
                          : '#EEF2FF'
                        : isDark
                        ? '#0F172A'
                        : '#F8FAFC',
                      borderColor: active ? '#6366F1' : colors.cardBorder,
                    },
                  ]}
                  onPress={() => {
                    setCategory(cat.id);
                    triggerHaptic(8);
                  }}
                >
                  <Ionicons
                    name={cat.icon}
                    size={14}
                    color={active ? '#6366F1' : colors.textMuted}
                  />
                  <Text
                    style={[
                      styles.catChipText,
                      { color: active ? '#6366F1' : colors.textPrimary },
                    ]}
                  >
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Asking Price (Cost) with quick chips */}
          <View style={{ marginTop: 12 }}>
            <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
              {ds.askingPriceLabel}
            </Text>
            <View
              style={[
                styles.priceBox,
                {
                  backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                  borderColor: colors.cardBorder,
                },
              ]}
            >
              <Text style={[styles.currencySign, { color: colors.textMuted }]}>{symbol}</Text>
              <TextInput
                style={[styles.priceInput, { color: colors.textPrimary }]}
                keyboardType="decimal-pad"
                value={askingPriceStr}
                onChangeText={setAskingPriceStr}
                placeholder={ds.costPlaceholderOwned}
                placeholderTextColor={colors.textMuted}
              />
              {askingPriceStr.length > 0 && (
                <TouchableOpacity onPress={() => setAskingPriceStr('')} hitSlop={8}>
                  <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>
            <View style={styles.quickCostRow}>
              {[5, 10, 20, 30].map((amt) => (
                <TouchableOpacity
                  key={amt}
                  style={[
                    styles.quickCostChip,
                    { backgroundColor: isDark ? '#1E293B' : '#F1F5F9' },
                  ]}
                  onPress={() => {
                    const current = parseFloat(askingPriceStr.replace(',', '.')) || 0;
                    setAskingPriceStr(String(current + amt));
                    triggerHaptic(8);
                  }}
                >
                  <Text style={[styles.quickCostText, { color: colors.textSecondary }]}>
                    +{amt}{symbol}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Collapsible Optional Details Strip */}
          <TouchableOpacity
            style={[
              styles.optionalToggleRow,
              {
                backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                borderColor: colors.cardBorder,
              },
            ]}
            onPress={() => {
              setShowOptionalDetails((prev) => !prev);
              triggerHaptic(8);
            }}
            activeOpacity={0.75}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.optionalToggleTitle, { color: colors.textPrimary }]}>
                {ds.optionalDetailsToggle}
              </Text>
              <Text style={[styles.optionalToggleSub, { color: colors.textMuted }]} numberOfLines={1}>
                {(PLATFORMS.find((p) => p.id === platformId)?.name || 'Vinted')} ·{' '}
                {(conditions.find((c) => c.id === condition)?.label || ds.condGood)}
                {size ? ` · ${size}` : ''}
                {color ? ` · ${color}` : ''}
              </Text>
            </View>
            <Ionicons
              name={showOptionalDetails ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={colors.textMuted}
            />
          </TouchableOpacity>

          {showOptionalDetails && (
            <View style={{ marginTop: 10 }}>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                    borderColor: colors.cardBorder,
                    color: colors.textPrimary,
                  },
                ]}
                placeholder={ds.modelPlaceholder}
                placeholderTextColor={colors.textMuted}
                value={modelDetail}
                onChangeText={setModelDetail}
              />

              {/* Condition Pills */}
              <Text style={[styles.sectionLabel, { color: colors.textSecondary, marginTop: 12 }]}>
                {ds.conditionLabel}
              </Text>
              <View style={styles.conditionRow}>
                {conditions.map((cond) => {
                  const active = condition === cond.id;
                  return (
                    <TouchableOpacity
                      key={cond.id}
                      style={[
                        styles.conditionPill,
                        {
                          backgroundColor: active
                            ? '#6366F1'
                            : isDark
                            ? '#0F172A'
                            : '#F8FAFC',
                          borderColor: active ? '#6366F1' : colors.cardBorder,
                        },
                      ]}
                      onPress={() => setCondition(cond.id)}
                    >
                      <Text
                        style={[
                          styles.conditionText,
                          { color: active ? '#FFFFFF' : colors.textSecondary },
                        ]}
                        numberOfLines={1}
                      >
                        {cond.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Optional Resale Override + Size & Color */}
              <View style={[styles.dualRow, { marginTop: 12 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                    {ds.resaleOverrideLabel}
                  </Text>
                  <View
                    style={[
                      styles.priceBox,
                      {
                        backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                        borderColor: colors.cardBorder,
                      },
                    ]}
                  >
                    <Text style={[styles.currencySign, { color: colors.textMuted }]}>{symbol}</Text>
                    <TextInput
                      style={[styles.priceInput, { color: colors.textPrimary }]}
                      keyboardType="decimal-pad"
                      value={resaleOverrideStr}
                      onChangeText={setResaleOverrideStr}
                      placeholder={ds.resaleOverridePlaceholder}
                      placeholderTextColor={colors.textMuted}
                    />
                  </View>
                </View>
              </View>

              <View style={[styles.dualRow, { marginTop: 10 }]}>
                <TextInput
                  style={[
                    styles.input,
                    {
                      flex: 1,
                      backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                      borderColor: colors.cardBorder,
                      color: colors.textPrimary,
                    },
                  ]}
                  placeholder={ds.sizePlaceholder}
                  placeholderTextColor={colors.textMuted}
                  value={size}
                  onChangeText={setSize}
                />
                <TextInput
                  style={[
                    styles.input,
                    {
                      flex: 1,
                      backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                      borderColor: colors.cardBorder,
                      color: colors.textPrimary,
                    },
                  ]}
                  placeholder={ds.colorPlaceholder}
                  placeholderTextColor={colors.textMuted}
                  value={color}
                  onChangeText={setColor}
                />
              </View>

              {/* Platform Pills */}
              <Text style={[styles.sectionLabel, { color: colors.textSecondary, marginTop: 12 }]}>
                {ds.platformLabel}
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                {PLATFORMS.map((p) => {
                  const active = platformId === p.id;
                  return (
                    <TouchableOpacity
                      key={p.id}
                      style={[
                        styles.platformPill,
                        {
                          backgroundColor: active
                            ? isDark
                              ? 'rgba(99,102,241,0.22)'
                              : '#EEF2FF'
                            : isDark
                            ? '#0F172A'
                            : '#F8FAFC',
                          borderColor: active ? p.color : colors.cardBorder,
                        },
                      ]}
                      onPress={() => setPlatformId(p.id)}
                    >
                      <View style={[styles.dot, { backgroundColor: p.color }]} />
                      <Text style={[styles.platformText, { color: colors.textPrimary }]}>
                        {p.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}

          {/* Analyze CTA */}
          <Animated.View
            style={{
              transform: [
                {
                  scale: pulseAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 0.97],
                  }),
                },
              ],
              marginTop: 16,
            }}
          >
            <TouchableOpacity
              style={[styles.analyzeBtn, { backgroundColor: '#6366F1' }]}
              onPress={handleAnalyze}
              activeOpacity={0.85}
              disabled={analyzing}
            >
              <Ionicons
                name={analyzing ? 'sync' : 'sparkles'}
                size={18}
                color="#FFFFFF"
              />
              <Text style={styles.analyzeBtnText}>
                {analyzing ? ds.analyzingBtn : ds.analyzeBtn}
              </Text>
            </TouchableOpacity>
          </Animated.View>
        </View>

        {/* Results: Deal Verdict + Live Comps + Listing Studio */}
        {evaluation && (
          <Animated.View style={{ opacity: resultFadeAnim }}>
            {/* Recognized Barcode/ISBN Banner */}
            {recognizedItem && (
              <View
                style={[
                  styles.recognizedCard,
                  {
                    backgroundColor: isDark ? 'rgba(16,185,129,0.14)' : '#ECFDF5',
                    borderColor: '#10B981',
                  },
                ]}
              >
                <Ionicons name="checkmark-circle" size={20} color="#10B981" />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.recognizedTitle, { color: colors.textPrimary }]} numberOfLines={2}>
                    {recognizedItem.title}
                  </Text>
                  <Text style={[styles.recognizedMeta, { color: colors.textSecondary }]} numberOfLines={1}>
                    {[recognizedItem.brand, recognizedItem.subTypeLabel, recognizedItem.publisher]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>
              </View>
            )}

            {/* Verdict Hero Card */}
            <View
              style={[
                styles.verdictCard,
                {
                  backgroundColor: verdictStyle.softBg,
                  borderColor: verdictStyle.bg,
                },
              ]}
            >
              <View style={styles.verdictHeader}>
                <View style={styles.verdictLeftBadges}>
                  <View style={[styles.verdictPill, { backgroundColor: verdictStyle.bg }]}>
                    <Ionicons name={verdictStyle.icon} size={15} color="#FFFFFF" />
                    <Text style={styles.verdictPillText}>{verdictStyle.label}</Text>
                  </View>
                  {evaluation.boosterLabel && (
                    <View
                      style={[
                        styles.boosterBadge,
                        { backgroundColor: isDark ? 'rgba(99,102,241,0.28)' : '#EEF2FF' },
                      ]}
                    >
                      <Text style={styles.boosterText}>✨ {evaluation.boosterLabel}</Text>
                    </View>
                  )}
                </View>

                <View style={styles.scoreBox}>
                  <Text style={[styles.scoreLabel, { color: colors.textMuted }]}>
                    {ds.dealScore}
                  </Text>
                  <Text style={[styles.scoreValue, { color: verdictStyle.bg }]}>
                    {evaluation.score}/100
                  </Text>
                </View>
              </View>

              {/* Big Profit */}
              <View style={styles.profitRow}>
                <View>
                  <Text style={[styles.profitEyebrow, { color: colors.textSecondary }]}>
                    {ds.estNetProfit}
                  </Text>
                  <Text style={[styles.profitHero, { color: verdictStyle.bg }]}>
                    {evaluation.netProfit >= 0 ? '+' : ''}
                    {formatPrice(evaluation.netProfit)}
                  </Text>
                </View>

                <View style={styles.kpiCol}>
                  <View
                    style={[
                      styles.kpiChip,
                      { backgroundColor: isDark ? 'rgba(15,23,42,0.7)' : '#FFFFFF' },
                    ]}
                  >
                    <Text style={[styles.kpiText, { color: colors.textPrimary }]}>
                      {evaluation.isOwnClosetItem
                        ? `${strings.calculator.margin}: ${evaluation.marginPercent.toFixed(0)}%`
                        : `ROI: ${evaluation.roiPercent.toFixed(0)}%`}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.kpiChip,
                      { backgroundColor: isDark ? 'rgba(15,23,42,0.7)' : '#FFFFFF' },
                    ]}
                  >
                    <Text style={[styles.kpiText, { color: colors.textPrimary }]}>
                      {sellSpeedLabel}
                    </Text>
                  </View>
                </View>
              </View>

              {/* 3 Price Tiers + Live Fine-Tune Controls */}
              <View
                style={[
                  styles.priceTiersRow,
                  { backgroundColor: isDark ? 'rgba(15,23,42,0.65)' : '#FFFFFF' },
                ]}
              >
                <TouchableOpacity
                  style={styles.tierCol}
                  onPress={() => runInstantRecalc(evaluation.quickSalePrice)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.tierLabel, { color: colors.textMuted }]}>
                    {ds.quickSale}
                  </Text>
                  <Text style={[styles.tierVal, { color: colors.textPrimary }]}>
                    {formatPrice(evaluation.quickSalePrice)}
                  </Text>
                </TouchableOpacity>

                <View style={[styles.tierCol, styles.tierColMid]}>
                  <Text style={[styles.tierLabel, { color: '#6366F1', fontWeight: '700' }]}>
                    {ds.recommended}
                  </Text>
                  <View style={styles.tuneRow}>
                    <TouchableOpacity
                      style={[
                        styles.tuneBtn,
                        { backgroundColor: isDark ? '#1E293B' : '#EEF2FF' },
                      ]}
                      onPress={() => {
                        const step = evaluation.recommendedPrice < 20 ? 2 : 5;
                        runInstantRecalc(evaluation.recommendedPrice - step);
                      }}
                    >
                      <Text style={styles.tuneBtnText}>
                        -{evaluation.recommendedPrice < 20 ? 2 : 5}
                      </Text>
                    </TouchableOpacity>
                    <Text style={[styles.tierVal, { color: '#6366F1' }]}>
                      {formatPrice(evaluation.recommendedPrice)}
                    </Text>
                    <TouchableOpacity
                      style={[
                        styles.tuneBtn,
                        { backgroundColor: isDark ? '#1E293B' : '#EEF2FF' },
                      ]}
                      onPress={() => {
                        const step = evaluation.recommendedPrice < 20 ? 2 : 5;
                        runInstantRecalc(evaluation.recommendedPrice + step);
                      }}
                    >
                      <Text style={styles.tuneBtnText}>
                        +{evaluation.recommendedPrice < 20 ? 2 : 5}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.tierCol}
                  onPress={() => runInstantRecalc(evaluation.highPrice)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.tierLabel, { color: colors.textMuted }]}>
                    {ds.highTarget}
                  </Text>
                  <Text style={[styles.tierVal, { color: colors.textPrimary }]}>
                    {formatPrice(evaluation.highPrice)}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Transparent Price Confidence Pill */}
              <TouchableOpacity
                style={[
                  styles.confidenceBar,
                  {
                    backgroundColor: priceVerified
                      ? isDark
                        ? 'rgba(16,185,129,0.16)'
                        : '#ECFDF5'
                      : isDark
                      ? 'rgba(245,158,11,0.16)'
                      : '#FFFBEB',
                  },
                ]}
                onPress={() => {
                  if (!priceVerified && compLinks[0]) {
                    Linking.openURL(compLinks[0].url);
                  }
                }}
                activeOpacity={priceVerified ? 1 : 0.75}
              >
                <Ionicons
                  name={priceVerified ? 'shield-checkmark' : 'information-circle-outline'}
                  size={15}
                  color={priceVerified ? '#10B981' : '#D97706'}
                />
                <Text
                  style={[
                    styles.confidenceText,
                    { color: priceVerified ? '#10B981' : isDark ? '#FCD34D' : '#B45309' },
                  ]}
                >
                  {priceVerified ? ds.priceVerifiedBadge : ds.priceEstimatedBadge}
                </Text>
                {!priceVerified && (
                  <Ionicons name="open-outline" size={13} color={isDark ? '#FCD34D' : '#B45309'} />
                )}
              </TouchableOpacity>

              {/* Max Buy Tip */}
              <View style={styles.maxBuyBar}>
                <Ionicons name="bulb-outline" size={16} color={verdictStyle.bg} />
                <Text style={[styles.maxBuyText, { color: colors.textPrimary }]}>
                  {t('dealScanner.maxBuyTip', { price: formatPrice(evaluation.maxBuyPrice) })}
                </Text>
              </View>
            </View>

            {/* 1-Tap Live Comps */}
            <View
              style={[
                styles.card,
                { backgroundColor: colors.card, borderColor: colors.cardBorder },
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
                {ds.liveCompsTitle}
              </Text>
              <View style={styles.compsRow}>
                {compLinks.map((link) => (
                  <TouchableOpacity
                    key={link.id}
                    style={[
                      styles.compBtn,
                      {
                        backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                        borderColor: colors.cardBorder,
                      },
                    ]}
                    onPress={() => Linking.openURL(link.url)}
                    activeOpacity={0.75}
                  >
                    <View style={[styles.dot, { backgroundColor: link.color }]} />
                    <Text style={[styles.compBtnText, { color: colors.textPrimary }]}>
                      {link.label}
                    </Text>
                    <Ionicons name="open-outline" size={12} color={colors.textMuted} />
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Smart SEO Listing Studio */}
            {activeListing && (
              <View
                style={[
                  styles.card,
                  { backgroundColor: colors.card, borderColor: colors.cardBorder },
                ]}
              >
                <View style={styles.studioHeader}>
                  <Ionicons name="document-text" size={18} color="#6366F1" />
                  <Text style={[styles.cardTitle, { color: colors.textPrimary, marginBottom: 0 }]}>
                    {ds.listingStudioTitle}
                  </Text>
                </View>

                <View
                  style={[
                    styles.listingTabBar,
                    { backgroundColor: isDark ? '#0F172A' : '#F1F5F9' },
                  ]}
                >
                  {(
                    [
                      { id: 'vinted', label: ds.tabVinted },
                      { id: 'ebay', label: ds.tabEbay },
                      { id: 'hype', label: ds.tabHype },
                    ] as const
                  ).map((tab) => {
                    const active = activeListingTab === tab.id;
                    return (
                      <TouchableOpacity
                        key={tab.id}
                        style={[
                          styles.listingTab,
                          active && { backgroundColor: '#6366F1' },
                        ]}
                        onPress={() => setActiveListingTab(tab.id)}
                      >
                        <Text
                          style={[
                            styles.listingTabText,
                            { color: active ? '#FFFFFF' : colors.textSecondary },
                          ]}
                          numberOfLines={1}
                        >
                          {tab.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View
                  style={[
                    styles.listingBox,
                    {
                      backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                      borderColor: colors.cardBorder,
                    },
                  ]}
                >
                  <Text
                    style={[styles.listingTitle, { color: colors.textPrimary }]}
                    selectable
                  >
                    {activeListing.title}
                  </Text>
                  <Text
                    style={[styles.listingDesc, { color: colors.textSecondary }]}
                    selectable
                  >
                    {activeListing.description}
                  </Text>
                  <Text style={styles.listingTags} selectable>
                    {activeListing.hashtags}
                  </Text>
                </View>

                <View style={styles.listingActionRow}>
                  <TouchableOpacity
                    style={[
                      styles.secondaryActionBtn,
                      {
                        backgroundColor: isDark ? '#1E293B' : '#EEF2FF',
                        borderColor: '#6366F1',
                      },
                    ]}
                    onPress={handleShareListing}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="share-social-outline" size={16} color="#6366F1" />
                    <Text style={[styles.secondaryActionText, { color: '#6366F1' }]}>
                      {ds.shareListing}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.saveInvBtn, { backgroundColor: '#10B981' }]}
                    onPress={handleSaveToInventory}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="add-circle" size={18} color="#FFFFFF" />
                    <Text style={styles.saveInvText}>{ds.saveToInventory}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </Animated.View>
        )}
      </ScrollView>

      <BarcodeScannerModal
        visible={barcodeModalVisible}
        onClose={() => setBarcodeModalVisible(false)}
        onResult={handleBarcodeResult}
      />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  resetIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
    marginTop: 2,
  },
  quotaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  quotaText: {
    fontSize: 11,
    fontWeight: '800',
  },
  historyRow: {
    gap: 8,
    paddingVertical: 2,
  },
  historyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: 180,
  },
  historyText: {
    fontSize: 11,
    fontWeight: '700',
    flexShrink: 1,
  },
  historyProfit: {
    fontSize: 11,
    fontWeight: '800',
  },
  photoCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
  },
  photoEmptyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  photoPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  photoThumb: {
    width: 72,
    height: 88,
    borderRadius: 12,
  },
  photoPreviewInfo: {
    flex: 1,
  },
  photoIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  photoSub: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16,
  },
  photoBtnRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  primaryPhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  primaryPhotoBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  smallPhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  smallPhotoBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  iconOnlyBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 12,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    fontWeight: '500',
  },
  chipRow: {
    gap: 8,
    paddingVertical: 6,
  },
  brandChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  brandChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  catChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  conditionRow: {
    flexDirection: 'row',
    gap: 6,
  },
  conditionPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  conditionText: {
    fontSize: 11,
    fontWeight: '700',
  },
  dualRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  priceBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
  },
  currencySign: {
    fontSize: 16,
    fontWeight: '700',
    marginRight: 6,
  },
  priceInput: {
    flex: 1,
    fontSize: 17,
    fontWeight: '800',
  },
  quickCostRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  quickCostChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  quickCostText: {
    fontSize: 11,
    fontWeight: '700',
  },
  optionalToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  optionalToggleTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  optionalToggleSub: {
    fontSize: 11,
    marginTop: 2,
  },
  platformPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  platformText: {
    fontSize: 12,
    fontWeight: '700',
  },
  analyzeBtn: {
    height: 52,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  analyzeBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  verdictCard: {
    borderRadius: 20,
    borderWidth: 1.5,
    padding: 16,
    marginBottom: 14,
  },
  recognizedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    marginBottom: 12,
  },
  recognizedTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  recognizedMeta: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  verdictHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  verdictLeftBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  verdictPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  verdictPillText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.6,
  },
  boosterBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  boosterText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#6366F1',
  },
  scoreBox: {
    alignItems: 'flex-end',
  },
  scoreLabel: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  scoreValue: {
    fontSize: 18,
    fontWeight: '900',
  },
  profitRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
  },
  profitEyebrow: {
    fontSize: 12,
    fontWeight: '600',
  },
  profitHero: {
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  kpiCol: {
    gap: 6,
    alignItems: 'flex-end',
  },
  kpiChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  kpiText: {
    fontSize: 11,
    fontWeight: '700',
  },
  priceTiersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    paddingVertical: 10,
    marginTop: 14,
  },
  tierCol: {
    flex: 0.85,
    alignItems: 'center',
  },
  tierColMid: {
    flex: 1.4,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: 'rgba(148,163,184,0.25)',
  },
  tierLabel: {
    fontSize: 10,
    fontWeight: '600',
  },
  tierVal: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2,
  },
  tuneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  tuneBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  tuneBtnText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#6366F1',
  },
  maxBuyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  confidenceBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    marginTop: 10,
  },
  confidenceText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
  },
  maxBuyText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
  },
  compsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  compBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  compBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  studioHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  listingTabBar: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 3,
    gap: 4,
    marginBottom: 12,
  },
  listingTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
  },
  listingTabText: {
    fontSize: 11,
    fontWeight: '700',
  },
  listingBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
  },
  listingTitle: {
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 8,
  },
  listingDesc: {
    fontSize: 13,
    lineHeight: 19,
  },
  listingTags: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6366F1',
    marginTop: 10,
  },
  listingActionRow: {
    marginTop: 14,
    gap: 10,
  },
  secondaryActionBtn: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryActionText: {
    fontSize: 13,
    fontWeight: '800',
  },
  saveInvBtn: {
    height: 50,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveInvText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
