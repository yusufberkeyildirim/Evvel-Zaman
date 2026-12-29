// Klavye odağı: sayfa yeniden yazılınca basılan düğme kaybolmasın, klavyeyle gezen baştan başlamasın.

let klavye = false;
document.addEventListener('keydown', () => (klavye = true), true);
document.addEventListener('pointerdown', () => (klavye = false), true);

/** Odağı verir, sayfayı kaydırmaz. Odak çerçevesi yalnızca klavye kullananlara görünür. */
export function odakla(oge: Element | null | undefined): void {
  const ayar: FocusOptions & { focusVisible?: boolean } = { preventScroll: true, focusVisible: klavye };
  (oge as HTMLElement | null | undefined)?.focus(ayar);
}

/** Alanın içinde odakta olan düğmeyi, alan yeniden yazılınca da bulacak CSS seçicisi. */
export function odakSecicisi(alan: Element): string | null {
  const dugme = document.activeElement;
  if (!(dugme instanceof HTMLElement) || dugme === alan || !alan.contains(dugme)) return null;
  const sira = dugme.closest('.adim, nav'); // "Sonraki evre" gibi düğmelerin yazdığı sayı her basışta değişir
  if (sira) return `${sira.matches('nav') ? 'nav' : '.adim'} button:nth-child(${[...sira.children].indexOf(dugme) + 1})`;
  const veri = Object.entries(dugme.dataset)[0];
  return veri ? `button[data-${veri[0]}="${CSS.escape(veri[1] ?? '')}"]` : 'h2';
}

/** Alanı yeniden yazar, odaktaki düğmeye odağı geri verir. O düğme artık yoksa en yakın kullanılabilen düğme seçilir. */
export function odagiKoru(alan: Element, yaz: () => void): void {
  const secici = odakSecicisi(alan);
  yaz();
  if (!secici) return;
  const yanindaki = /^(\.adim|nav)/.exec(secici)?.[0];
  odakla(
    alan.querySelector(`${secici}:not(:disabled)`) ??
      (yanindaki ? alan.querySelector(`${yanindaki} button:not(:disabled)`) : null) ??
      alan.querySelector('h2')
  );
}
