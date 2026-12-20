import React from 'react'
import Searching from '../pages/Searching';
import Navigation from '../pages/Navigation';
import '../styles/Home.css';

// Change this if you rename the GitHub repository.
const GITHUB_URL = 'https://github.com/Sathwik8923/Genesis_Price_Alert';

function Home() {
    return (
        <div className="dh-main-wrapper">
            <Navigation />

            <main>
                <Searching />
            </main>

            <footer className="dh-footer">
                <div className="dh-footer-grid">
                    <div>
                        <h3>DealHunt</h3>
                        <p>Compare prices across four Indian stores and get an email when a price drops.</p>
                    </div>
                    <div>
                        <h4>Stores</h4>
                        <p>Amazon</p>
                        <p>Flipkart</p>
                        <p>Croma</p>
                        <p>Reliance Digital</p>
                    </div>
                    <div>
                        <h4>Project</h4>
                        <p><a href={GITHUB_URL} target="_blank" rel="noreferrer">Source code on GitHub</a></p>
                        <p>Prices are read from public store pages and can differ slightly from the final price at checkout.</p>
                    </div>
                </div>
                <div className="dh-footer-bottom">
                    © {new Date().getFullYear()} DealHunt. A personal project.
                </div>
            </footer>
        </div>
    )
}
export default Home;
