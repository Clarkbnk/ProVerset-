import { resolve } from 'node:path';

const jyo = process.env.PV_JYO_KITS || 'C:/Users/arnau/OneDrive/Documents/ChatGPT/ARCANUM/arcanum-app/outputs/jyo-kits-2026-11-30';
const deps = resolve(jyo, '.qa-runtime/node_modules');
export default {
  root: import.meta.dirname,
  base: './',
  publicDir: false,
  css: { postcss: { plugins: [] } },
  plugins: [{
    name: 'proversets-reader-actions',
    enforce: 'pre',
    transform(code, id) {
      const file=id.replaceAll('\\', '/');
      if (file.endsWith('/module/app/reader-selection.tsx')) {
        const targets="closest('button,a,input,select,textarea')";
        if (!code.includes(targets)) throw Error('Vérifier les cibles ignorées par la sélection de texte JYO.');
        return code.replace(targets,"closest('button,a,input,select,textarea,[data-verse-number],[data-bible-range=selected]')");
      }
      if (!file.endsWith('/module/app/book-reader.tsx')) return;
      const changes = [
        ['onShare?:(text:string)=>void', 'onShare?:(text:string, segments:Row[])=>void'],
        ['onShare(selection.text);smart.clear();hide()', 'onShare(selection.text,selection.segments);smart.clear();hide()'],
        ['<Share2 size={16}/> Partager</button>', 'Voir la fiche</button>'],
        ["{onShare?' / 500 caractères · partage':' caractères sélectionnés'}", "{' caractères sélectionnés'}"],
        ["{onShare&&selection.text.trim().replace(/\\s+/g,' ').length>500&&<small className=\"selection-limit\">Sélection libre · Raccourcissez l’extrait avant de le partager.</small>}", ''],
        ["[['gold','doré'],['green','vert'],['pink','rose']]", "[['blue','bleu'],['purple','violet'],['pink','rose']]"],
        ["next?'Suivant':'Terminer le livre'", "next?'Terminer le chapitre · suivant':'Terminer le chapitre'"]
      ];
      for (const [before, after] of changes) {
        if (!code.includes(before)) throw Error('Le lecteur JYO a changé : vérifier l’adaptation « '+before+' ».');
        code = code.replaceAll(before, after);
      }
      return code;
    }
  }],
  resolve: { alias: { '@jyo': resolve(jyo, 'kit-01/module'), react: resolve(deps, 'react'),
    'react-dom': resolve(deps, 'react-dom'), 'lucide-react': resolve(deps, 'lucide-react') } },
  build: { outDir: resolve(import.meta.dirname, '../app/assets/reader'), emptyOutDir: false }
};
