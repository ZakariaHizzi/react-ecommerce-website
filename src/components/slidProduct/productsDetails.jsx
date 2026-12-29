/* eslint-disable jsx-a11y/alt-text */
import React, { useContext, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Header from "../header";
import Footer from "../../footer";
import "./product.css";
import { TiShoppingCart } from "react-icons/ti";
import { FaStar, FaRegHeart, FaShare } from "react-icons/fa";
import { cartContext } from "../../context/contextcategory";
import { authContext } from "../../context/authcontext";
import toast from "react-hot-toast";
import Pagetransition from "../pagetransition";
import Productdetailsloading from "./productdetailsloading";
import { getProductById } from "../../services/catalog";

function ProductsDetails() {
  const { addItem, cartItem } = useContext(cartContext);
  const { isAuthenticated } = useContext(authContext);
  const { id } = useParams();
  const [product, setproduct] = useState(null);
  const [loading, setloading] = useState(true);

  useEffect(() => {
    let active = true;
    setloading(true);

    getProductById(id)
      .then((data) => {
        if (!active) return;
        setproduct(data);
      })
      .catch((error) => {
        console.error("Failed to load product:", error);
        if (active) setproduct(null);
      })
      .finally(() => {
        if (active) setloading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);
  const navigate = useNavigate();
  var isincart = "";
  if (product) {
    isincart = cartItem.some((i) => i.id === product.id);
  }
  const hundelAddItem = (item) => {
    if (!isAuthenticated) {
      toast.error("Please login to add items to cart");
      navigate("/login");
      return;
    }
    addItem(item);
    toast.success(
      <div className="toast-wapper">
        <img src={item.images[0]} alt="" />
        <div className="toast-content">
          <strong>{item.title}</strong>
          added to cart
        </div>
        <button className="btn" onClick={() => navigate("/cart")}>
          View in cart
        </button>
      </div>,
      { duration: 2000 },
    );
  };
  if (loading) return <Productdetailsloading />;
  if (!product) {
    return (
      <>
        <Header />
        <Pagetransition>
          <div className="item-details">
            <div className="site-container">
              <div className="detailes-item">
                <h1>Product not found</h1>
                <Link to="/products" className="btn">
                  Back to products
                </Link>
              </div>
            </div>
          </div>
        </Pagetransition>
        <Footer />
      </>
    );
  }
  return (
    <>
      <Header />
      <Pagetransition>
        <div>
          <div className="item-details">
            <div className="site-container">
              <div className="images-item">
                <div className="big-img">
                  <img id="big-img" src={product.images[0]} alt="" />
                </div>
                <div className="sm-images">
                  {product.images.map((img, index) => (
                    <img
                      key={index}
                      src={img}
                      onClick={() => {
                        document.getElementById("big-img").src = img;
                      }}
                    ></img>
                  ))}
                </div>
              </div>

              <div className="detailes-item">
                <div className="name">
                  <h1>{product.title}</h1>
                </div>
                <div className="stars">
                  <FaStar />
                  <FaStar />
                  <FaStar />
                  <FaStar />
                </div>
                <p className="price">${product.price}</p>
                <h5>
                  Availability : <span>{product.availabilityStatus}</span>
                </h5>
                <h5>
                  Brand : <span>{product.brand}</span>
                </h5>
                <p className="description"> {product.description}</p>
                <button
                  className={` btn ${isincart ? "incart" : ""}`}
                  onClick={() => {
                    hundelAddItem(product);
                  }}
                >
                  {isincart ? "in cart" : "add to card"} <TiShoppingCart />
                </button>
                <div className="icons">
                  <span>
                    <FaRegHeart />
                  </span>
                  <span>
                    <FaShare />
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Pagetransition>
      <Footer />
    </>
  );
}

export default ProductsDetails;
