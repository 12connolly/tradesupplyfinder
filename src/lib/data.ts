import { cities } from '@/data/cities';
import { suppliers } from '@/data/suppliers';
import { tradeCategories } from '@/data/categories';
import { City, Supplier, TradeCategory, TradeCategorySlug } from '@/data/types';

export function getAllCities(): City[] {
  return cities;
}

export function getAllSuppliers(): Supplier[] {
  return suppliers;
}

export function getSupplierBySlug(slug: string): Supplier | undefined {
  return suppliers.find((supplier) => supplier.slug === slug);
}

export function getAllTradeCategories(): TradeCategory[] {
  return tradeCategories;
}

export function getTradeCategoryBySlug(slug: string): TradeCategory | undefined {
  return tradeCategories.find((category) => category.slug === slug);
}

export function getCityBySlug(stateSlug: string, citySlug: string): City | undefined {
  return cities.find((city) => city.stateSlug === stateSlug && city.slug === citySlug);
}

function isInCity(supplier: Supplier, city: City): boolean {
  return supplier.stateAbbr === city.stateAbbr && supplier.city === city.name;
}

export function getSupplierCity(supplier: Supplier): City | undefined {
  return cities.find((city) => isInCity(supplier, city));
}

export function getCitiesByState(stateSlug: string): City[] {
  return cities.filter((city) => city.stateSlug === stateSlug);
}

export function getSuppliersByCity(city: City): Supplier[] {
  return suppliers
    .filter((supplier) => isInCity(supplier, city))
    .sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
}

export function getSuppliersByCityAndTrade(city: City, trade: TradeCategorySlug): Supplier[] {
  return getSuppliersByCity(city).filter((supplier) => supplier.trades.includes(trade));
}

export function getSuppliersByState(stateSlug: string): Supplier[] {
  return suppliers
    .filter((supplier) => getSupplierCity(supplier)?.stateSlug === stateSlug)
    .sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
}

export function getAllStateSlugs(): string[] {
  return Array.from(new Set(cities.map((city) => city.stateSlug)));
}

export function getStateNameFromSlug(stateSlug: string): string {
  return cities.find((city) => city.stateSlug === stateSlug)?.state ?? stateSlug;
}

export function getAllStatesWithCounts(): { name: string; slug: string; cityCount: number; supplierCount: number }[] {
  const byState = new Map<string, { name: string; slug: string; cityCount: number; supplierCount: number }>();

  for (const city of cities) {
    if (!byState.has(city.stateSlug)) {
      byState.set(city.stateSlug, {
        name: city.state,
        slug: city.stateSlug,
        cityCount: 0,
        supplierCount: 0,
      });
    }

    const record = byState.get(city.stateSlug);
    if (record) {
      record.cityCount += 1;
    }
  }

  for (const supplier of suppliers) {
    const city = getSupplierCity(supplier);
    if (!city) continue;

    const record = byState.get(city.stateSlug);
    if (record) {
      record.supplierCount += 1;
    }
  }

  return Array.from(byState.values()).sort((a, b) => a.name.localeCompare(b.name));
}

export function getNearbyCities(city: City, limit = 6): City[] {
  return cities
    .filter((candidate) => candidate.slug !== city.slug && candidate.stateSlug === city.stateSlug)
    .slice(0, limit);
}
