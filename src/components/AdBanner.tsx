import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { isProUser } from '../services/proManager';
import { useTheme } from '../context/ThemeContext';
import { useTranslation } from '../i18n';

interface AdBannerProps {
  onUpgradePress: () => void;
}

export const AdBanner: React.FC<AdBannerProps> = ({ onUpgradePress }) => {
  const { colors, isDark } = useTheme();
  const { strings } = useTranslation();
  const [isPro, setIsPro] = useState(false);

  useEffect(() => {
    try {
      setIsPro(isProUser());
    } catch {
      setIsPro(false);
    }
  }, []);

  // Pro users never see the upgrade strip
  if (isPro) {
    return null;
  }

  return (
    <TouchableOpacity
      style={[
        styles.container,
        {
          backgroundColor: isDark ? '#111827' : '#F8FAFC',
          borderTopColor: colors.cardBorder,
        },
      ]}
      onPress={onUpgradePress}
      activeOpacity={0.8}
    >
      <View style={styles.leftRow}>
        <View
          style={[
            styles.proBadge,
            { backgroundColor: isDark ? 'rgba(99, 102, 241, 0.22)' : '#EEF2FF' },
          ]}
        >
          <Ionicons name="sparkles" size={11} color={isDark ? '#A5B4FC' : '#4F46E5'} />
          <Text style={[styles.proBadgeText, { color: isDark ? '#A5B4FC' : '#4F46E5' }]}>
            {strings.banner.sponsor}
          </Text>
        </View>
        <View style={styles.textCol}>
          <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={1}>
            {strings.banner.proTagline}
          </Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]} numberOfLines={1}>
            {strings.banner.proSub}
          </Text>
        </View>
      </View>

      <View
        style={[
          styles.ctaPill,
          { backgroundColor: isDark ? '#4F46E5' : '#6366F1' },
        ]}
      >
        <Text style={styles.ctaText}>{strings.banner.removeAds}</Text>
        <Ionicons name="chevron-forward" size={12} color="#FFFFFF" />
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderTopWidth: 1,
    gap: 10,
  },
  leftRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
  },
  proBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 3,
  },
  proBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  textCol: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 12,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 10,
    marginTop: 1,
  },
  ctaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    gap: 2,
  },
  ctaText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
