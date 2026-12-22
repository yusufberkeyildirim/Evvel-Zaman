import './stil.css';
import { Uygulama } from './arayuz/uygulama';

const uygulama = new Uygulama();
// Tarayıcının konsolunda "tarih.kure" yazıp küreyi inceleyebilirsin. Yalnızca geliştirirken açıktır.
if (import.meta.env.DEV) Object.assign(window, { tarih: uygulama });
