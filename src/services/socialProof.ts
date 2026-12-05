import { Share } from 'react-native';
import { InventoryItem } from '../types';
import { formatCurrency } from './feeCalculator';
import { getPlatformById } from './customPlatformManager';
import { getSavedLanguage } from '../i18n/LanguageContext';

export async function shareSoldProfit(
  item: InventoryItem,
  netProfit: number,
  roiPercent: number
): Promise<boolean> {
  try {
    const salePrice = item.actualSellingPrice || item.targetSellingPrice;
    const platform = getPlatformById(item.platformId)?.name || 'Vinted/eBay';
    const profitSign = netProfit >= 0 ? '+' : '';
    const lang = getSavedLanguage();

    const templates = {
      it: {
        header: `🔥 VENDITA CONCLUSA SU ${platform.toUpperCase()}! 📈`,
        cost: `🛒 Costo acquisto: ${formatCurrency(item.purchaseCost)}`,
        price: `💰 Prezzo vendita: ${formatCurrency(salePrice)}`,
        profit: `🚀 Guadagno Netto: ${profitSign}${formatCurrency(netProfit)} (ROI ${roiPercent >= 0 ? '+' : ''}${Math.round(roiPercent)}%)`,
        footer: 'Calcolato con precisione su ResellTracker 📱',
        title: `Affare Resell: ${profitSign}${formatCurrency(netProfit)}`,
      },
      en: {
        header: `🔥 SALE CLOSED ON ${platform.toUpperCase()}! 📈`,
        cost: `🛒 Purchase cost: ${formatCurrency(item.purchaseCost)}`,
        price: `💰 Selling price: ${formatCurrency(salePrice)}`,
        profit: `🚀 Net Profit: ${profitSign}${formatCurrency(netProfit)} (ROI ${roiPercent >= 0 ? '+' : ''}${Math.round(roiPercent)}%)`,
        footer: 'Tracked accurately with ResellTracker 📱',
        title: `Resell Deal: ${profitSign}${formatCurrency(netProfit)}`,
      },
      fr: {
        header: `🔥 VENTE CONCLUE SUR ${platform.toUpperCase()} ! 📈`,
        cost: `🛒 Coût d'achat : ${formatCurrency(item.purchaseCost)}`,
        price: `💰 Prix de vente : ${formatCurrency(salePrice)}`,
        profit: `🚀 Bénéfice Net : ${profitSign}${formatCurrency(netProfit)} (ROI ${roiPercent >= 0 ? '+' : ''}${Math.round(roiPercent)}%)`,
        footer: 'Calculé avec précision sur ResellTracker 📱',
        title: `Vente Resell : ${profitSign}${formatCurrency(netProfit)}`,
      },
      es: {
        header: `🔥 ¡VENTA CERRADA EN ${platform.toUpperCase()}! 📈`,
        cost: `🛒 Coste de compra: ${formatCurrency(item.purchaseCost)}`,
        price: `💰 Precio de venta: ${formatCurrency(salePrice)}`,
        profit: `🚀 Beneficio Neto: ${profitSign}${formatCurrency(netProfit)} (ROI ${roiPercent >= 0 ? '+' : ''}${Math.round(roiPercent)}%)`,
        footer: 'Calculado con precisión en ResellTracker 📱',
        title: `Venta Resell: ${profitSign}${formatCurrency(netProfit)}`,
      },
      de: {
        header: `🔥 VERKAUF AUF ${platform.toUpperCase()} ABGESCHLOSSEN! 📈`,
        cost: `🛒 Einkaufspreis: ${formatCurrency(item.purchaseCost)}`,
        price: `💰 Verkaufspreis: ${formatCurrency(salePrice)}`,
        profit: `🚀 Nettogewinn: ${profitSign}${formatCurrency(netProfit)} (ROI ${roiPercent >= 0 ? '+' : ''}${Math.round(roiPercent)}%)`,
        footer: 'Präzise getrackt mit ResellTracker 📱',
        title: `Resell-Deal: ${profitSign}${formatCurrency(netProfit)}`,
      },
    };

    const tpl = templates[lang] || templates.en;
    const message = `${tpl.header}\n\n👕 ${item.title}\n${tpl.cost}\n${tpl.price}\n${tpl.profit}\n\n${tpl.footer}`;

    const result = await Share.share({
      title: tpl.title,
      message,
    });

    return result.action === Share.sharedAction;
  } catch (err) {
    console.error('Error sharing profit deal:', err);
    return false;
  }
}
