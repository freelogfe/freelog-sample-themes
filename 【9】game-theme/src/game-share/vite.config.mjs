import {readFile} from 'node:fs/promises';
export default {
  base:'./',
  plugins:[{name:'qr-license', async generateBundle() {
    this.emitFile({type:'asset', fileName:'LICENSE-qrcode.txt', source:await readFile(new URL('./LICENSE-qrcode.txt',import.meta.url),'utf8')});
  }}]
};
