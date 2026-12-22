// src/model/donemOzeti.ts için denemeler. Çalıştırmak için: npm run ilk-parca
import { describe, expect, it } from 'vitest';
import { donemBul } from '../src/model/depo';
import { DonemOzeti } from '../src/model/donemOzeti';
import type { Donem, Savas } from '../src/model/turler';

/** Yalnızca denemede gereken alanları olan küçük bir dönem. */
function donem(yil: number, savaslar: { devletler: string[]; yalnizUlkede?: boolean }[] = []): Donem {
  return { yil, savaslar: savaslar as Savas[] } as Donem;
}

describe('1. savasSayisi', () => {
  it('savaşları sayar', () => expect(new DonemOzeti(donem(1530, [{ devletler: [] }, { devletler: [] }])).savasSayisi()).toBe(2));
  it('yalnizUlkede olanları saymaz', () =>
    expect(new DonemOzeti(donem(1530, [{ devletler: [] }, { devletler: [], yalnizUlkede: true }])).savasSayisi()).toBe(1));
  it('savaş yoksa 0', () => expect(new DonemOzeti(donem(1530)).savasSayisi()).toBe(0));
});

describe('2. yuzyil', () => {
  it.each([
    [1530, '16. yüzyıl'],
    [1900, '19. yüzyıl'],
    [1901, '20. yüzyıl'],
    [100, '1. yüzyıl'],
    [-500, 'MÖ 5. yüzyıl']
  ])('%i → %s', (yil, beklenen) => expect(new DonemOzeti(donem(yil)).yuzyil()).toBe(beklenen));
});

describe('3. enCokSavasan', () => {
  it('en çok geçeni bulur', () =>
    expect(new DonemOzeti(donem(1530, [{ devletler: ['Fransa', 'Roma'] }, { devletler: ['Roma'] }])).enCokSavasan()).toBe('Roma'));
  it('eşitlikte önce geçen kazanır', () =>
    expect(new DonemOzeti(donem(1530, [{ devletler: ['Fransa'] }, { devletler: ['Roma'] }])).enCokSavasan()).toBe('Fransa'));
  it('yalnizUlkede olan savaşa bakmaz', () =>
    expect(
      new DonemOzeti(
        donem(1530, [{ devletler: ['Fransa'] }, { devletler: ['Roma'], yalnizUlkede: true }, { devletler: ['Roma'], yalnizUlkede: true }])
      ).enCokSavasan()
    ).toBe('Fransa'));
  it('savaş yoksa "Yok"', () => expect(new DonemOzeti(donem(1530)).enCokSavasan()).toBe('Yok'));
  it('gerçek veride çalışır', () => expect(new DonemOzeti(donemBul(1530)).enCokSavasan()).toBe('Osmanlı İmparatorluğu'));
});
