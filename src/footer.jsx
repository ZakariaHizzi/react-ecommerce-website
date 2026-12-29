import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getFeaturedCategories } from "./services/catalog";
import {
  FaHeadset,
  FaFacebookF,
  FaTwitter,
  FaInstagram,
  FaYoutube,
  FaCcVisa,
  FaCcMastercard,
  FaCcPaypal,
  FaApplePay,
} from "react-icons/fa";

export default function Footer() {
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    let active = true;
    getFeaturedCategories()
      .then((items) => {
        if (active) setCategories(items);
      })
      .catch((error) => {
        console.error("Failed to load footer categories:", error);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <footer className="site-footer">
      <div className="site-container">
        <div className="footer-top" style={{ paddingTop: "20px" }}>
          <div className="footer-brand">
            <p className="brand-desc">
              Your one-stop shop for quality products with fast delivery, secure
              payment and 24/7 support.
            </p>
            <div className="footer-social">
              <a href="#" aria-label="Facebook">
                <FaFacebookF />
              </a>
              <a href="#" aria-label="Twitter">
                <FaTwitter />
              </a>
              <a href="#" aria-label="Instagram">
                <FaInstagram />
              </a>
              <a href="#" aria-label="Youtube">
                <FaYoutube />
              </a>
            </div>
          </div>

          <div className="footer-col">
            <h4>Categories</h4>
            <div className="footer-links">
              {categories.map((c) => (
                <Link key={c.slug} to={`/category/${c.slug}`}>
                  {c.name}
                </Link>
              ))}
            </div>
          </div>

          <div className="footer-col">
            <h4>Customer Service</h4>
            <div className="footer-links">
              <Link to="/products">All Products</Link>
              <Link to="/cart">Your Cart</Link>
              <Link to="/profile">My Profile &amp; Orders</Link>
              <a href="#">F.A.Q.'s</a>
              <a href="#">Help Center</a>
            </div>
          </div>

          <div className="footer-col">
            <h4>Information</h4>
            <div className="footer-links">
              <Link to="/">Home</Link>
              <a href="#">Delivery Information</a>
              <a href="#">Payment & Shipping</a>
              <a href="#">Privacy Policy</a>
              <a href="#">Terms & Conditions</a>
            </div>
          </div>
        </div>
      </div>

      <div className="footer-bottom">
        <div className="site-container">
          <p>&copy; 2026 MyShop. All rights reserved.</p>
          <div className="footer-payments">
            <FaCcVisa />
            <FaCcMastercard />
            <FaCcPaypal />
            <FaApplePay />
          </div>
        </div>
      </div>
    </footer>
  );
}
