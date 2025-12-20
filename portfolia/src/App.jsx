import React from 'react';  
import "./index.css";
import {Home,About,Contact,Projects} from './index.js';
import {Routes,Route,BrowserRouter as Router} from 'react-router-dom';
import Navbar from './components/Navbar';

const App = () => {
    return (
        <main className="bg-slate-50">
            <Router>
                <Navbar/>
                <Routes>
                    <Route path="/" element={<Home/>} />
                    <Route path="/about" element={<About/>} />
                    <Route path="/contact" element={<Contact/>} />
                    <Route path="/projects" element={<Projects/>} />
                </Routes>
            </Router>
        </main>
    );
}
export default App;