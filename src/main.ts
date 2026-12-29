import './stil.css';
import { Uygulama } from './arayuz/uygulama';

const uygulama = new Uygulama();
// Tarayıcının konsolunda "tarih.kure" yazıp küreyi inceleyebilirsin. Yalnızca geliştirirken açıktır.
if (import.meta.env.DEV) Object.assign(window, { tarih: uygulama });
// Telefona uygulama gibi kurulabilsin ve internetsiz açılabilsin diye (public/sw.js). Dosyaları saklarken ilk haritayı yavaşlatmasın diye onu bekler.
else if ('serviceWorker' in navigator) void uygulama.kure.ilkHarita.then(() => navigator.serviceWorker.register('./sw.js')).catch(() => {});
