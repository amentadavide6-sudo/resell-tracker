import React, { useState, useRef, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  FlatList,
  Image,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useTranslation } from '../i18n';
import { useCurrency } from '../context/CurrencyContext';
import { setSeenOnboarding } from '../services/onboarding';
import { FiscalSettingsSheet } from './FiscalSettingsSheet';

interface OnboardingModalProps {
  visible: boolean;
  onClose: () => void;
}

interface SlideMeta {
  id: string;
  accent: string;
  accentSoftLight: string;
  accentSoftDark: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const SLIDES: SlideMeta[] = [
  {
    id: 'marketplaces',
    accent: '#6366F1',
    accentSoftLight: '#EEF2FF',
    accentSoftDark: '#1E1B4B',
    icon: 'globe-outline',
  },
  {
    id: 'profit',
    accent: '#10B981',
    accentSoftLight: '#ECFDF5',
    accentSoftDark: '#064E3B',
    icon: 'trending-up',
  },
  {
    id: 'inventory',
    accent: '#3B82F6',
    accentSoftLight: '#EFF6FF',
    accentSoftDark: '#172554',
    icon: 'layers-outline',
  },
  {
    id: 'fiscal',
    accent: '#8B5CF6',
    accentSoftLight: '#F5F3FF',
    accentSoftDark: '#2E1065',
    icon: 'shield-checkmark-outline',
  },
  {
    id: 'club',
    accent: '#F59E0B',
    accentSoftLight: '#FFFBEB',
    accentSoftDark: '#451A03',
    icon: 'trophy-outline',
  },
];

export const OnboardingModal: React.FC<OnboardingModalProps> = ({ visible, onClose }) => {
  const { colors, isDark } = useTheme();
  const { strings } = useTranslation();
  const { formatCurrency } = useCurrency();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [fiscalSheetVisible, setFiscalSheetVisible] = useState(false);

  const flatListRef = useRef<FlatList<SlideMeta>>(null);
  const scrollX = useRef(new Animated.Value(0)).current;

  const totalSteps = SLIDES.length;
  const isLastSlide = currentIndex === totalSteps - 1;
  const currentAccent = SLIDES[currentIndex]?.accent || colors.primary;

  useEffect(() => {
    if (visible) {
      setCurrentIndex(0);
      scrollX.setValue(0);
      setTimeout(() => {
        flatListRef.current?.scrollToOffset({ offset: 0, animated: false });
      }, 0);
    }
  }, [visible, scrollX]);

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: Array<{ index?: number | null }> }) => {
      const idx = viewableItems[0]?.index;
      if (typeof idx === 'number') {
        setCurrentIndex(idx);
      }
    }
  ).current;

  const viewabilityConfig = useRef({ viewAreaCoveragePercentThreshold: 50 }).current;

  const goToIndex = (index: number) => {
    const clamped = Math.max(0, Math.min(totalSteps - 1, index));
    flatListRef.current?.scrollToOffset({ offset: clamped * width, animated: true });
    setCurrentIndex(clamped);
  };

  const handleNext = () => {
    if (isLastSlide) {
      setSeenOnboarding(true);
      onClose();
    } else {
      goToIndex(currentIndex + 1);
    }
  };

  const handleBack = () => {
    if (currentIndex > 0) {
      goToIndex(currentIndex - 1);
    }
  };

  const handleSkip = () => {
    setSeenOnboarding(true);
    onClose();
  };

  const getStepContent = (index: number) => {
    switch (index) {
      case 0:
        return {
          tag: strings.tour.slide1Tag,
          title: strings.tour.step1Title,
          desc: strings.tour.step1Desc,
        };
      case 1:
        return {
          tag: strings.tour.slide2Tag,
          title: strings.tour.step2Title,
          desc: strings.tour.step2Desc,
        };
      case 2:
        return {
          tag: strings.tour.slide3Tag,
          title: strings.tour.step3Title,
          desc: strings.tour.step3Desc,
        };
      case 3:
        return {
          tag: strings.tour.slide4Tag,
          title: strings.tour.step4Title,
          desc: strings.tour.step4Desc,
        };
      case 4:
      default:
        return {
          tag: strings.tour.slide5Tag,
          title: strings.tour.step5Title,
          desc: strings.tour.step5Desc,
        };
    }
  };

  const renderHeroVisual = (index: number, slide: SlideMeta) => {
    const surfaceBg = isDark ? '#161F30' : '#FFFFFF';
    const surfaceBorder = isDark ? '#283548' : '#E2E8F0';
    const subtleBg = isDark ? '#0F172A' : '#F8FAFC';

    switch (index) {
      case 0:
        return (
          <View style={[styles.heroCard, { backgroundColor: surfaceBg, borderColor: surfaceBorder }]}>
            {/* Brand mark */}
            <View style={styles.brandRow}>
              <View style={[styles.logoRing, { borderColor: `${slide.accent}44` }]}>
                <Image
                  source={require('../../assets/icon.png')}
                  style={styles.brandLogo}
                  resizeMode="cover"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.brandName, { color: colors.textPrimary }]}>ResellTracker</Text>
                <Text style={[styles.brandSub, { color: colors.textSecondary }]} numberOfLines={1}>
                  Vinted • eBay • Depop • Wallapop
                </Text>
              </View>
              <View style={[styles.livePill, { backgroundColor: isDark ? '#064E3B' : '#ECFDF5' }]}>
                <View style={styles.liveDot} />
                <Text style={styles.liveText}>PRO</Text>
              </View>
            </View>

            {/* Platform chips */}
            <View style={styles.chipGrid}>
              <View
                style={[
                  styles.platformChip,
                  {
                    backgroundColor: isDark ? '#0F2928' : '#E6FAF8',
                    borderColor: '#00A896',
                  },
                ]}
              >
                <View style={[styles.colorDot, { backgroundColor: '#00A896' }]} />
                <Text style={[styles.chipLabel, { color: isDark ? '#5EEAD4' : '#0F766E' }]}>Vinted</Text>
                <View style={[styles.feeChip, { backgroundColor: '#00A896' }]}>
                  <Text style={styles.feeChipText}>0%</Text>
                </View>
              </View>

              <View style={[styles.platformChip, { backgroundColor: subtleBg, borderColor: surfaceBorder }]}>
                <View style={[styles.colorDot, { backgroundColor: '#E53238' }]} />
                <Text style={[styles.chipLabel, { color: colors.textPrimary }]}>eBay</Text>
              </View>

              <View style={[styles.platformChip, { backgroundColor: subtleBg, borderColor: surfaceBorder }]}>
                <View style={[styles.colorDot, { backgroundColor: '#FF2300' }]} />
                <Text style={[styles.chipLabel, { color: colors.textPrimary }]}>Depop</Text>
              </View>

              <View style={[styles.platformChip, { backgroundColor: subtleBg, borderColor: surfaceBorder }]}>
                <View style={[styles.colorDot, { backgroundColor: '#8E1632' }]} />
                <Text style={[styles.chipLabel, { color: colors.textPrimary }]}>Poshmark</Text>
              </View>

              <View
                style={[
                  styles.platformChip,
                  {
                    backgroundColor: isDark ? '#1E1B4B' : '#EEF2FF',
                    borderColor: '#6366F1',
                    borderStyle: 'dashed',
                  },
                ]}
              >
                <Text style={[styles.chipLabel, { color: '#6366F1' }]}>{strings.tour.slide1NewBtn}</Text>
              </View>
            </View>

            {/* Footer hint */}
            <View style={[styles.hintBar, { backgroundColor: subtleBg }]}>
              <Ionicons name="globe-outline" size={14} color={slide.accent} />
              <Text style={[styles.hintText, { color: colors.textSecondary }]} numberOfLines={2}>
                {strings.tour.slide1Hint}
              </Text>
            </View>
          </View>
        );

      case 1:
        return (
          <View style={[styles.heroCard, { backgroundColor: surfaceBg, borderColor: surfaceBorder }]}>
            <View
              style={[
                styles.fintechProfitBox,
                {
                  backgroundColor: isDark ? '#064E3B33' : '#ECFDF5',
                  borderColor: isDark ? '#10B98155' : '#A7F3D0',
                },
              ]}
            >
              <View style={styles.profitHeader}>
                <View>
                  <Text style={[styles.profitKicker, { color: isDark ? '#6EE7B7' : '#047857' }]}>
                    {strings.tour.slide2ProfitLabel}
                  </Text>
                  <Text style={[styles.profitValue, { color: isDark ? '#34D399' : '#059669' }]}>
                    +{formatCurrency(19.5)}
                  </Text>
                </View>
                <View style={styles.roiPill}>
                  <Ionicons name="trending-up" size={13} color="#FFFFFF" />
                  <Text style={styles.roiPillText}>ROI +390%</Text>
                </View>
              </View>

              <View style={styles.splitBarTrack}>
                <View style={[styles.splitSeg, { flex: 78, backgroundColor: '#10B981' }]} />
                <View style={[styles.splitSeg, { flex: 16, backgroundColor: '#3B82F6' }]} />
                <View style={[styles.splitSeg, { flex: 6, backgroundColor: '#F59E0B' }]} />
              </View>

              <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: '#10B981' }]} />
                  <Text style={[styles.legendText, { color: colors.textSecondary }]}>
                    {strings.tour.slide2LegendNet}
                  </Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: '#3B82F6' }]} />
                  <Text style={[styles.legendText, { color: colors.textSecondary }]}>
                    {strings.tour.slide2LegendCost}
                  </Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: '#F59E0B' }]} />
                  <Text style={[styles.legendText, { color: colors.textSecondary }]}>
                    {strings.tour.slide2LegendFee}
                  </Text>
                </View>
              </View>
            </View>

            <View style={[styles.hintBar, { backgroundColor: subtleBg }]}>
              <Ionicons name="cash-outline" size={14} color={slide.accent} />
              <Text style={[styles.hintText, { color: colors.textSecondary }]} numberOfLines={2}>
                {strings.tour.slide2Hint}
              </Text>
            </View>
          </View>
        );

      case 2:
        return (
          <View style={[styles.heroCard, { backgroundColor: surfaceBg, borderColor: surfaceBorder }]}>
            <View style={[styles.itemMockRow, { backgroundColor: subtleBg, borderColor: surfaceBorder }]}>
              <View style={[styles.itemThumb, { backgroundColor: isDark ? '#1E293B' : '#EEF2FF' }]}>
                <Ionicons name="shirt-outline" size={26} color="#6366F1" />
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.itemBadgesRow}>
                  <View style={[styles.statusBadge, { backgroundColor: isDark ? '#1E3A8A' : '#DBEAFE' }]}>
                    <Text style={[styles.statusBadgeText, { color: isDark ? '#93C5FD' : '#1D4ED8' }]}>
                      {strings.tour.slide3Status}
                    </Text>
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: isDark ? '#334155' : '#E2E8F0' }]}>
                    <Text style={[styles.statusBadgeText, { color: colors.textPrimary }]}>
                      {strings.tour.slide3Stock}
                    </Text>
                  </View>
                </View>
                <Text style={[styles.itemTitleText, { color: colors.textPrimary }]} numberOfLines={1}>
                  {strings.tour.slide3ItemTitle}
                </Text>
                <View style={styles.miniChannelsRow}>
                  {['Vinted', 'Wallapop', 'eBay'].map((ch) => (
                    <View
                      key={ch}
                      style={[
                        styles.miniChannelChip,
                        { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: surfaceBorder },
                      ]}
                    >
                      <Text style={[styles.miniChannelText, { color: colors.textSecondary }]}>{ch}</Text>
                    </View>
                  ))}
                </View>
              </View>
            </View>

            <View style={[styles.hintBar, { backgroundColor: subtleBg }]}>
              <Ionicons name="checkmark-done-circle" size={15} color="#10B981" />
              <Text style={[styles.hintText, { color: colors.textSecondary }]} numberOfLines={2}>
                {strings.tour.slide3Hint}
              </Text>
            </View>
          </View>
        );

      case 3:
        return (
          <View style={[styles.heroCard, { backgroundColor: surfaceBg, borderColor: surfaceBorder }]}>
            <View style={[styles.fiscalBox, { backgroundColor: subtleBg, borderColor: surfaceBorder }]}>
              <View style={styles.fiscalTopRow}>
                <Text style={[styles.fiscalTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                  {strings.tour.slide4Title}
                </Text>
                <View style={[styles.safePill, { backgroundColor: isDark ? '#064E3B' : '#DCFCE7' }]}>
                  <View style={styles.safeDot} />
                  <Text style={[styles.safePillText, { color: isDark ? '#34D399' : '#15803D' }]}>
                    {strings.tour.slide4Safe}
                  </Text>
                </View>
              </View>

              <Text style={[styles.fiscalSubText, { color: colors.textSecondary }]}>
                {strings.tour.slide4Sub.replace('{amount}', formatCurrency(480))}
              </Text>

              <View style={[styles.fiscalTrack, { backgroundColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
                <View style={[styles.fiscalFill, { width: '40%', backgroundColor: '#10B981' }]} />
              </View>
            </View>

            <TouchableOpacity
              style={[
                styles.fiscalActionBtn,
                {
                  backgroundColor: isDark ? '#2E1065' : '#F5F3FF',
                  borderColor: slide.accent,
                },
              ]}
              onPress={() => setFiscalSheetVisible(true)}
              activeOpacity={0.8}
            >
              <Ionicons name="options-outline" size={16} color={slide.accent} />
              <Text style={[styles.fiscalActionText, { color: slide.accent }]} numberOfLines={1}>
                {strings.fiscalSheet?.configureFiscalBtn ?? 'Configure Fiscal Settings & Currency'}
              </Text>
              <Ionicons name="chevron-forward" size={15} color={slide.accent} />
            </TouchableOpacity>
          </View>
        );

      case 4:
      default:
        return (
          <View style={[styles.heroCard, { backgroundColor: surfaceBg, borderColor: surfaceBorder }]}>
            <View
              style={[
                styles.clubHeaderCard,
                {
                  backgroundColor: isDark ? '#451A0344' : '#FFFBEB',
                  borderColor: isDark ? '#F59E0B55' : '#FDE68A',
                },
              ]}
            >
              <View style={styles.clubRankRow}>
                <Text style={[styles.clubRankText, { color: isDark ? '#FCD34D' : '#B45309' }]}>
                  👑 {strings.tour.slide5Rank}
                </Text>
                <View style={styles.xpPill}>
                  <Text style={styles.xpPillText}>+200 XP ⚡</Text>
                </View>
              </View>

              <View style={styles.perksRow}>
                <View style={[styles.perkTile, { backgroundColor: isDark ? '#1E1B4B' : '#EEF2FF' }]}>
                  <Ionicons name="share-social" size={16} color="#6366F1" />
                  <Text style={[styles.perkTileText, { color: isDark ? '#A5B4FC' : '#4F46E5' }]} numberOfLines={1}>
                    {strings.tour.slide5Story}
                  </Text>
                </View>
                <View style={[styles.perkTile, { backgroundColor: isDark ? '#064E3B' : '#ECFDF5' }]}>
                  <Ionicons name="cloud-done" size={16} color="#10B981" />
                  <Text style={[styles.perkTileText, { color: isDark ? '#6EE7B7' : '#059669' }]} numberOfLines={1}>
                    {strings.tour.slide5Backup}
                  </Text>
                </View>
              </View>
            </View>

            <View style={[styles.hintBar, { backgroundColor: subtleBg }]}>
              <Ionicons name="sparkles" size={14} color="#F59E0B" />
              <Text style={[styles.hintText, { color: colors.textSecondary }]} numberOfLines={2}>
                {strings.tour.slide5Hint}
              </Text>
            </View>
          </View>
        );
    }
  };

  const renderSlide = ({ item, index }: { item: SlideMeta; index: number }) => {
    const content = getStepContent(index);
    const inputRange = [(index - 1) * width, index * width, (index + 1) * width];

    const scale = scrollX.interpolate({
      inputRange,
      outputRange: [0.92, 1, 0.92],
      extrapolate: 'clamp',
    });

    const opacity = scrollX.interpolate({
      inputRange,
      outputRange: [0.4, 1, 0.4],
      extrapolate: 'clamp',
    });

    const translateY = scrollX.interpolate({
      inputRange,
      outputRange: [18, 0, 18],
      extrapolate: 'clamp',
    });

    return (
      <View style={[styles.slidePage, { width }]}>
        {/* Ambient soft glow orb behind hero card */}
        <View
          pointerEvents="none"
          style={[
            styles.glowOrb,
            {
              backgroundColor: item.accent,
              opacity: isDark ? 0.14 : 0.1,
            },
          ]}
        />

        <Animated.View
          style={[
            styles.slideInner,
            {
              opacity,
              transform: [{ scale }, { translateY }],
            },
          ]}
        >
          {/* Accent Kicker Pill */}
          <View
            style={[
              styles.kickerPill,
              {
                backgroundColor: isDark ? item.accentSoftDark : item.accentSoftLight,
                borderColor: `${item.accent}33`,
              },
            ]}
          >
            <Ionicons name={item.icon} size={13} color={item.accent} />
            <Text style={[styles.kickerText, { color: item.accent }]}>{content.tag}</Text>
          </View>

          {/* Hero Preview Card */}
          <View style={styles.heroContainer}>{renderHeroVisual(index, item)}</View>

          {/* Editorial Title & Subtitle */}
          <View style={styles.copyBlock}>
            <Text style={[styles.slideTitle, { color: colors.textPrimary }]}>{content.title}</Text>
            <Text style={[styles.slideDesc, { color: colors.textSecondary }]}>{content.desc}</Text>
          </View>
        </Animated.View>
      </View>
    );
  };

  return (
    <>
      <Modal
        visible={visible}
        animationType="fade"
        transparent={false}
        statusBarTranslucent
        onRequestClose={handleSkip}
      >
        <View
          style={[
            styles.root,
            {
              backgroundColor: colors.background,
              paddingTop: Math.max(insets.top, 16),
              paddingBottom: Math.max(insets.bottom, 20),
            },
          ]}
        >
          {/* Top Bar: Step Counter + Skip */}
          <View style={styles.topBar}>
            <View
              style={[
                styles.stepPill,
                {
                  backgroundColor: isDark ? '#161F30' : '#FFFFFF',
                  borderColor: colors.cardBorder,
                },
              ]}
            >
              <Text style={[styles.stepPillText, { color: colors.textSecondary }]}>
                {strings.tour.stepIndicator
                  .replace('{current}', (currentIndex + 1).toString())
                  .replace('{total}', totalSteps.toString())}
              </Text>
            </View>

            {!isLastSlide ? (
              <TouchableOpacity onPress={handleSkip} style={styles.skipBtn} activeOpacity={0.7}>
                <Text style={[styles.skipText, { color: colors.textMuted }]}>{strings.tour.skip}</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.skipPlaceholder} />
            )}
          </View>

          {/* Swipeable Full-Screen Slides */}
          <View style={styles.carouselWrapper}>
            <Animated.FlatList
              ref={flatListRef}
              data={SLIDES}
              keyExtractor={(item) => item.id}
              renderItem={renderSlide}
              horizontal
              pagingEnabled
              bounces={false}
              showsHorizontalScrollIndicator={false}
              onScroll={Animated.event(
                [{ nativeEvent: { contentOffset: { x: scrollX } } }],
                { useNativeDriver: false }
              )}
              scrollEventThrottle={16}
              onViewableItemsChanged={onViewableItemsChanged}
              viewabilityConfig={viewabilityConfig}
              getItemLayout={(_, idx) => ({
                length: width,
                offset: width * idx,
                index: idx,
              })}
            />
          </View>

          {/* Animated Pagination Indicators */}
          <View style={styles.dotsRow}>
            {SLIDES.map((s, i) => {
              const dotInputRange = [(i - 1) * width, i * width, (i + 1) * width];
              const dotWidth = scrollX.interpolate({
                inputRange: dotInputRange,
                outputRange: [8, 28, 8],
                extrapolate: 'clamp',
              });
              const dotOpacity = scrollX.interpolate({
                inputRange: dotInputRange,
                outputRange: [0.28, 1, 0.28],
                extrapolate: 'clamp',
              });

              return (
                <TouchableOpacity
                  key={s.id}
                  onPress={() => goToIndex(i)}
                  activeOpacity={0.7}
                  hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
                >
                  <Animated.View
                    style={[
                      styles.dot,
                      {
                        width: dotWidth,
                        opacity: dotOpacity,
                        backgroundColor: i === currentIndex ? currentAccent : colors.textMuted,
                      },
                    ]}
                  />
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Bottom Navigation Bar */}
          <View style={styles.bottomBar}>
            {currentIndex > 0 && (
              <TouchableOpacity
                style={[
                  styles.backBtn,
                  {
                    backgroundColor: isDark ? '#161F30' : '#FFFFFF',
                    borderColor: colors.cardBorder,
                  },
                ]}
                onPress={handleBack}
                activeOpacity={0.75}
              >
                <Ionicons name="arrow-back" size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[
                styles.primaryCta,
                {
                  backgroundColor: currentAccent,
                  shadowColor: currentAccent,
                },
              ]}
              onPress={handleNext}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryCtaText}>
                {isLastSlide ? strings.tour.finish : strings.tour.next}
              </Text>
              <Ionicons
                name={isLastSlide ? 'sparkles' : 'arrow-forward'}
                size={18}
                color="#FFFFFF"
              />
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <FiscalSettingsSheet
        visible={fiscalSheetVisible}
        onClose={() => setFiscalSheetVisible(false)}
      />
    </>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 10,
  },
  stepPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  stepPillText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  skipBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  skipText: {
    fontSize: 14,
    fontWeight: '600',
  },
  skipPlaceholder: {
    width: 48,
  },
  carouselWrapper: {
    flex: 1,
  },
  slidePage: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    overflow: 'hidden',
  },
  glowOrb: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    top: '12%',
  },
  slideInner: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
  },
  kickerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    marginBottom: 20,
  },
  kickerText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  heroContainer: {
    width: '100%',
    marginBottom: 28,
  },
  heroCard: {
    width: '100%',
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
    gap: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 6,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoRing: {
    width: 48,
    height: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  brandLogo: {
    width: '100%',
    height: '100%',
  },
  brandName: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  brandSub: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  liveText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#10B981',
    letterSpacing: 0.5,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  platformChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
  },
  colorDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  chipLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  feeChip: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  feeChipText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  hintBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
  },
  hintText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 17,
  },
  fintechProfitBox: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  profitHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  profitKicker: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  profitValue: {
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: -0.8,
    marginTop: 2,
  },
  roiPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#10B981',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  roiPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  splitBarTrack: {
    flexDirection: 'row',
    height: 10,
    borderRadius: 999,
    overflow: 'hidden',
    gap: 3,
  },
  splitSeg: {
    height: '100%',
    borderRadius: 999,
  },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 11,
    fontWeight: '600',
  },
  itemMockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
  },
  itemThumb: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemBadgesRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 5,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  itemTitleText: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 6,
  },
  miniChannelsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  miniChannelChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  miniChannelText: {
    fontSize: 10,
    fontWeight: '600',
  },
  fiscalBox: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  fiscalTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  fiscalTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
  },
  safePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  safeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  safePillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  fiscalSubText: {
    fontSize: 12,
    fontWeight: '500',
  },
  fiscalTrack: {
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  fiscalFill: {
    height: '100%',
    borderRadius: 999,
  },
  fiscalActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  fiscalActionText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  clubHeaderCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  clubRankRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  clubRankText: {
    fontSize: 14,
    fontWeight: '800',
  },
  xpPill: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  xpPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  perksRow: {
    flexDirection: 'row',
    gap: 10,
  },
  perkTile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  perkTileText: {
    fontSize: 11,
    fontWeight: '700',
  },
  copyBlock: {
    width: '100%',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  slideTitle: {
    fontSize: 25,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: -0.5,
    lineHeight: 31,
    marginBottom: 10,
  },
  slideDesc: {
    fontSize: 15,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 22,
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 16,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 24,
  },
  backBtn: {
    width: 54,
    height: 54,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryCta: {
    flex: 1,
    height: 54,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 14,
    elevation: 5,
  },
  primaryCtaText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
});
