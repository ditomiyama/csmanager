import { render } from 'preact';
import { App } from './ui/App';
import '@fontsource/saira-condensed/latin-600.css';
import '@fontsource/saira-condensed/latin-700.css';
import '@fontsource/saira-condensed/latin-800.css';
import './ui/estilo.css';

render(<App />, document.getElementById('app')!);
