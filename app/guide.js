// guide.js — "Adım adım ilk parçam": delikli plaka çizdirerek programı öğretir
import { findRegions } from './profile.js';

export class Guide {
  constructor(api) { Object.assign(this, api); this.on = false; this.i = 0; this.el.onclick = e => { if (e.target.closest('button')) this.stop(); }; }
  steps() {
    const { S, sketcher: k } = this, f = t => S.part.features.filter(q => q.type === t), made = () => S.mode === 'sketch' && Object.values(k.sk?.e || {}).some(e => !e.ax);
    return [
      ['Çizim’e dokun, sonra Üst düzlem’i seç.', 'sketch', () => S.mode === 'sketch' || f('sketch').length > 0],
      ['Dikdörtgen seçili. Ortadaki beyaz noktadan başla, dışarı doğru sürükleyip bırak.', 'rect', () => made() || f('sketch').length > 0],
      ['Açılan kutulara Genişlik için 80, Yükseklik için 50 yaz. Sonra sağ üstten Bitir’e dokun.', null, () => f('sketch').length > 0 && S.mode === 'part'],
      ['Şeklin hazır. Uzat’a dokun, kalınlığa 10 yaz ve Tamam de.', 'extrude', () => f('extrude').length > 0 && !S.cmd],
      ['Şimdi delik: Delik’e dokun, plakanın üst yüzünde bir yere dokun, sonra Tamam de.', 'hole', () => f('hole').length > 0 && !S.cmd],
      ['Köşeleri yuvarlatalım: Radyüs’e dokun, plakanın dik kenarlarını seç (arkadakiler için parçayı çevir), yarıçapa 8 yaz, Tamam de.', 'fillet', () => f('fillet').length > 0 && !S.cmd],
      ['Parçan bitti. Üstteki Teknik resim’e dokun, ölçülü resmini gör.', null, () => S.mode === 'paper'],
      ['İşte ilk teknik resmin. PDF indir ile saklayabilirsin. Listeden bir işleme dönüp ölçüsünü değiştirirsen resim de değişir.', 'pdf', () => false],
    ];
  }
  async start() { await this.startNew(); this.on = true; this.i = 0; this.show(); }
  stop() { this.on = false; this.el.hidden = true; this.target = null; this.seenAll(); this.changed(); }
  get text() { return this.on ? this.steps()[this.i][0] : ''; }
  /** Biten adımları geç */
  check() { if (!this.on) return; const L = this.steps(), was = this.i; while (this.i < L.length - 1 && L[this.i][2]()) this.i++; if (this.i !== was) this.show(); }
  show() { const L = this.steps(), [t, tool] = L[this.i]; this.target = tool; this.el.hidden = false; this.el.innerHTML = `<b>${this.i + 1} / ${L.length}</b><p></p><button type="button" aria-label="Rehberi kapat">${this.icon('close')}</button>`; this.el.querySelector('p').textContent = t; this.changed(); }
}
