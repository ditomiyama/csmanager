import { render } from 'preact';
import { App } from './ui/App';
import { prepararSom } from './som/som';
import '@fontsource/saira-condensed/latin-600.css';
import '@fontsource/saira-condensed/latin-700.css';
import '@fontsource/saira-condensed/latin-800.css';
import './ui/estilo.css';

prepararSom();
render(<App />, document.getElementById('app')!);
