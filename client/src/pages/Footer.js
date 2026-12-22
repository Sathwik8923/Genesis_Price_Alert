import { Link } from 'react-router-dom';

export default function Footer() {
    return (
        <footer className="foot">
            <div><Link to="/" className="logo">Deal<span>Hunt</span></Link><p>Compare prices across Indian stores and get an email when yours drops.</p></div>
            <div><h4>Explore</h4><Link to="/">Search</Link><a href="/#how">How it works</a><a href="/#faq">FAQ</a></div>
            <div><h4>Account</h4><Link to="/tracked">Tracked products</Link><Link to="/price-alerts">Price alerts</Link><Link to="/signup">Sign up</Link></div>
            <div><h4>Stores</h4><span>Amazon</span><span>Flipkart</span><span>Croma</span><span>Reliance Digital</span></div>
            <small>Prices come from public store pages. Check the final price on the store before buying.</small>
        </footer>
    );
}
