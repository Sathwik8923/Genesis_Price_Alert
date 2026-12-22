import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faMobileScreenButton, faLaptop, faHeadphones, faClock, faTv, faSnowflake, faMagnifyingGlass, faScaleBalanced, faBullseye, faBell } from '@fortawesome/free-solid-svg-icons';

const CATEGORIES = [[faMobileScreenButton, 'Phones', 'Samsung Galaxy S25'], [faLaptop, 'Laptops', 'HP Pavilion laptop'], [faHeadphones, 'Headphones', 'Sony WH-1000XM5'],
    [faClock, 'Watches', 'Apple Watch SE'], [faTv, 'TVs', 'Samsung 55 inch TV'], [faSnowflake, 'Appliances', 'LG refrigerator']];
const STEPS = [[faMagnifyingGlass, 'Search once', 'We look through four stores for you.'], [faScaleBalanced, 'Compare', 'Each store’s price, side by side.'],
    [faBullseye, 'Set a target', 'Register, verify, and pick the price you want.'], [faBell, 'Get alerted', 'An email arrives when we see the drop.']];
const FAQ = [['Do I need an account to search?', 'No. Searching and comparing are open to everyone.'],
    ['When do I need one?', 'To track a price. You register and verify your email first.'],
    ['How often are prices checked?', 'Every 30 minutes. Always confirm the final price on the store.']];

export default function Landing({ onPick }) {
    const loggedIn = Boolean(localStorage.getItem('token'));
    return (
        <>
            <section className="band">
                <h2>Start with a category</h2>
                <div className="tiles">
                    {CATEGORIES.map(([icon, label, query]) => (
                        <button key={label} onClick={() => onPick(query)}><i><FontAwesomeIcon icon={icon} /></i>{label}<small>{query}</small></button>
                    ))}
                </div>
            </section>
            <section className="band" id="how">
                <h2>How DealHunt works</h2>
                <ol className="steps">{STEPS.map(([icon, t, d]) => <li key={t}><i><FontAwesomeIcon icon={icon} /></i><h3>{t}</h3><p>{d}</p></li>)}</ol>
            </section>
            <section className="band faq" id="faq">
                <h2>Questions</h2>
                {FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
            </section>
            <section className="cta">
                <h2>{loggedIn ? 'Your watchlist is waiting' : 'Stop checking prices by hand'}</h2>
                <p>{loggedIn ? 'See every product you track and every drop we found.' : 'Create a free account and let DealHunt watch the price for you.'}</p>
                <Link className="btn light" to={loggedIn ? '/tracked' : '/signup'}>{loggedIn ? 'Open tracked products' : 'Create a free account'}</Link>
            </section>
        </>
    );
}
