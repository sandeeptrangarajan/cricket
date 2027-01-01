import React from 'react';
import { createRoot } from 'react-dom/client';
import { loadTheme } from './components/ThemeButton.jsx';
import App from './App.jsx';
import './styles.css';
loadTheme();
createRoot(document.getElementById('root')).render(<App />);
