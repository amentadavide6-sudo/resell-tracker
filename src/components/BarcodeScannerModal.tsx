import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { CameraView, useCameraPermissions, BarcodeScanningResult } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from '../i18n';
import { BarcodeLookupResult, lookupBarcode } from '../services/barcodeLookup';
import { triggerHaptic } from '../services/haptics';

interface BarcodeScannerModalProps {
  visible: boolean;
  onClose: () => void;
  onResult: (result: BarcodeLookupResult) => void;
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  visible,
  onClose,
  onResult,
}) => {
  const insets = useSafeAreaInsets();
  const { strings } = useTranslation();
  const ds = strings.dealScanner;

  const [permission, requestPermission] = useCameraPermissions();
  const [torchOn, setTorchOn] = useState(false);
  const [lookingUp, setLookingUp] = useState(false);
  const [scannedCode, setScannedCode] = useState<string | null>(null);
  const lockRef = useRef(false);

  useEffect(() => {
    if (visible) {
      lockRef.current = false;
      setLookingUp(false);
      setScannedCode(null);
      setTorchOn(false);
      if (permission && !permission.granted && permission.canAskAgain) {
        requestPermission();
      }
    }
  }, [visible, permission?.granted]);

  const handleBarcodeScanned = async (event: BarcodeScanningResult) => {
    if (lockRef.current || !event?.data) return;
    lockRef.current = true;
    triggerHaptic(25);
    setScannedCode(event.data);
    setLookingUp(true);

    try {
      const result = await lookupBarcode(event.data);
      onResult(result);
    } finally {
      setLookingUp(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
      <View style={styles.root}>
        {/* Top Bar */}
        <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 14) + 8 }]}>
          <TouchableOpacity style={styles.circleBtn} onPress={onClose} activeOpacity={0.8}>
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </TouchableOpacity>

          <Text style={styles.topTitle}>{ds.barcodeTitle}</Text>

          <TouchableOpacity
            style={[styles.circleBtn, torchOn && { backgroundColor: '#6366F1' }]}
            onPress={() => setTorchOn((prev) => !prev)}
            activeOpacity={0.8}
          >
            <Ionicons name={torchOn ? 'flash' : 'flash-outline'} size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {!permission ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color="#6366F1" />
          </View>
        ) : !permission.granted ? (
          <View style={styles.centerBox}>
            <Ionicons name="camera-outline" size={48} color="#94A3B8" />
            <Text style={styles.permTitle}>{ds.barcodePermTitle}</Text>
            <Text style={styles.permSub}>{ds.barcodePermDesc}</Text>
            <TouchableOpacity
              style={styles.permBtn}
              onPress={() => {
                if (permission.canAskAgain) {
                  requestPermission();
                } else {
                  Linking.openSettings();
                }
              }}
            >
              <Text style={styles.permBtnText}>{ds.barcodeGrantBtn}</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.cameraWrap}>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              enableTorch={torchOn}
              barcodeScannerSettings={{
                barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'qr'],
              }}
              onBarcodeScanned={lookingUp ? undefined : handleBarcodeScanned}
            />

            {/* Viewfinder Overlay */}
            <View style={styles.overlay}>
              <View style={styles.scanFrame}>
                <View style={[styles.corner, styles.tl]} />
                <View style={[styles.corner, styles.tr]} />
                <View style={[styles.corner, styles.bl]} />
                <View style={[styles.corner, styles.br]} />
                <View style={styles.laserLine} />
              </View>

              <View style={styles.hintPill}>
                {lookingUp ? (
                  <View style={styles.loadingRow}>
                    <ActivityIndicator size="small" color="#10B981" />
                    <Text style={styles.hintText}>
                      {ds.barcodeSearching} ({scannedCode})
                    </Text>
                  </View>
                ) : (
                  <Text style={styles.hintText}>{ds.barcodeHint}</Text>
                )}
              </View>
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#020617',
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  cameraWrap: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(2, 6, 23, 0.35)',
    paddingHorizontal: 24,
  },
  scanFrame: {
    width: 270,
    height: 170,
    borderRadius: 18,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  corner: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderColor: '#10B981',
    borderWidth: 4,
  },
  tl: {
    top: 0,
    left: 0,
    borderRightWidth: 0,
    borderBottomWidth: 0,
    borderTopLeftRadius: 14,
  },
  tr: {
    top: 0,
    right: 0,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
    borderTopRightRadius: 14,
  },
  bl: {
    bottom: 0,
    left: 0,
    borderRightWidth: 0,
    borderTopWidth: 0,
    borderBottomLeftRadius: 14,
  },
  br: {
    bottom: 0,
    right: 0,
    borderLeftWidth: 0,
    borderTopWidth: 0,
    borderBottomRightRadius: 14,
  },
  laserLine: {
    width: '86%',
    height: 2,
    backgroundColor: 'rgba(16, 185, 129, 0.85)',
  },
  hintPill: {
    marginTop: 28,
    backgroundColor: 'rgba(15, 23, 42, 0.84)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  hintText: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 12,
  },
  permTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  permSub: {
    color: '#94A3B8',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  permBtn: {
    marginTop: 8,
    backgroundColor: '#6366F1',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  permBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
});
