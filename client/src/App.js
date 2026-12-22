import { Navigate, Route, Routes } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import Auth from './pages/Auth';
import Home from './pages/Home';
import Footer from './pages/Footer';
import { NavLink } from 'react-router-dom';
import Navigation from './pages/Navigation';
import { useState } from 'react';
import { isTokenValid } from './auth';
import RefreshHandler from './RefreshHandler';
import Tracked from './Tracked';
import EmailVerification from './pages/EmailVerification';
import PriceAlerts from './pages/PriceAlerts';
const App = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(() => isTokenValid(localStorage.getItem('token')));
  const guard = (element) => {
    return isAuthenticated ? <><Navigation /><header className="pagehead"><div><h1>Your price desk</h1><p>Watch products and review the drops we found.</p></div><div className="tabs"><NavLink to="/tracked">Tracked</NavLink><NavLink to="/price-alerts">Alerts</NavLink></div></header>{element}<Footer /></> : <Navigate to="/login" />
  }
  return (
    <div className="App">
      <RefreshHandler setIsAuthenticated={setIsAuthenticated} />
      <ToastContainer position="bottom-center" />
      <Routes>
        <Route path='/' element={<Home />} />
        <Route path='/login' element={<Auth key="login" mode="login" />} />
        <Route path='/signup' element={<Auth key="signup" mode="signup" />} />
        <Route path="/forgot-password" element={<Auth key="forgot" mode="forgot" />} />
        <Route path="/verify" element={<EmailVerification />} />
        <Route path="/reset" element={<Auth key="reset" mode="reset" />} />
        <Route path='/home' element={<Navigate to="/" replace />} />
        <Route path='/tracked' element={guard(<Tracked />)} />
        <Route path='/price-alerts' element={guard(<PriceAlerts />)} />
      </Routes>
    </div>
  );
}
export default App;