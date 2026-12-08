import React from 'react';
import ReactDOM from 'react-dom/client';
import { setSessionKey } from '../lib/api';
import BookApp from './BookApp';
import '../style.css';
import './book.css';

setSessionKey('bmp_passenger_token');

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BookApp />
  </React.StrictMode>,
);
