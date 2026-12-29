import { Navigate, Route, Routes } from "react-router-dom";
import Header from "./components/header";
import Login from "./components/Login";
import Home from "./components/Home";
import ProductsDetails from "./components/slidProduct/productsDetails";
import { useEffect, useState } from "react";
import { cartContext } from "./context/contextcategory";
import { AuthProvider } from "./context/authcontext";
import Cart from "./components/slidProduct/cart";
import Checkout from "./components/checkout";
import ProtectedRoute from "./components/ProtectedRoute";
import CustomerOnly from "./components/CustomerOnly";
import { Toaster } from "react-hot-toast";
import { AnimatePresence } from "motion/react";
import Categorypage from "./components/categorypage";
import Allproducts from "./components/Allproducts";
import Footer from "./footer";
import CreateAccount from "./components/createAcount";
import Admin from "./components/Admin";
import AdminRoute from "./components/AdminRoute";
import UsersAdmin from "./components/admin/UsersAdmin";
import ProductsAdmin from "./components/admin/ProductsAdmin";
import OrdersAdmin from "./components/admin/OrdersAdmin";
import Profile from "./components/Profile";

function App() {
  const [cartItem, setcartItem] = useState(() => {
    const saveCart = localStorage.getItem("cartItem");
    return saveCart ? JSON.parse(saveCart) : [];
  });
  // increaseQuantity
  const increaseQuantity = (id) => {
    setcartItem((pervItem) =>
      pervItem.map((item) =>
        item.id === id ? { ...item, quantity: item.quantity + 1 } : item,
      ),
    );
  };
  //  decreaseQuantity
  const decreaseQuantity = (id) => {
    setcartItem((pervItem) =>
      pervItem.map((item) =>
        item.id === id && item.quantity > 1
          ? { ...item, quantity: item.quantity - 1 }
          : item,
      ),
    );
  };
  // delete item
  const deleteitem = (id) => {
    setcartItem((pervItem) => pervItem.filter((item) => item.id !== id));
  };
  const addItem = (item) => {
    setcartItem((pervItem) => [...pervItem, { ...item, quantity: 1 }]);
  };
  const clearCart = () => {
    setcartItem([]);
  };
  useEffect(() => {
    localStorage.setItem("cartItem", JSON.stringify(cartItem));
  }, [cartItem]);
  return (
    <div className="App">
      <cartContext.Provider
        value={{
          cartItem,
          addItem,
          increaseQuantity,
          decreaseQuantity,
          deleteitem,
          clearCart,
        }}
      >
        <AuthProvider>
          <Toaster
            position="bottom-right"
            toastOptions={{
              style: {
                background: "#e9E9E98",
                borderRadius: "5px",
                padding: "10px",
              },
            }}
          />
          <AnimatePresence mode="wait">
            <Routes>
              <Route
                path="/"
                element={
                  <CustomerOnly>
                    <Home />
                  </CustomerOnly>
                }
              />
              <Route
                path="/login"
                element={
                  <CustomerOnly>
                    <Login />
                  </CustomerOnly>
                }
              />
              <Route
                path="/createaccount"
                element={
                  <CustomerOnly>
                    <CreateAccount />
                  </CustomerOnly>
                }
              />
              <Route
                path="/cart"
                element={
                  <CustomerOnly>
                    <ProtectedRoute>
                      <Cart />
                    </ProtectedRoute>
                  </CustomerOnly>
                }
              />
              <Route
                path="/checkout"
                element={
                  <CustomerOnly>
                    <ProtectedRoute>
                      <Checkout />
                    </ProtectedRoute>
                  </CustomerOnly>
                }
              />
              <Route
                path="/profile"
                element={
                  <CustomerOnly>
                    <ProtectedRoute>
                      <Profile />
                    </ProtectedRoute>
                  </CustomerOnly>
                }
              />
              <Route
                path="/admin"
                element={
                  <AdminRoute>
                    <Admin />
                  </AdminRoute>
                }
              >
                <Route index element={<Navigate to="/admin/users" replace />} />
                <Route path="users" element={<UsersAdmin />} />
                <Route path="products" element={<ProductsAdmin />} />
                <Route path="orders" element={<OrdersAdmin />} />
              </Route>
              <Route
                path="/products/:id"
                element={
                  <CustomerOnly>
                    <ProductsDetails />
                  </CustomerOnly>
                }
              />
              <Route
                path="/homecategory/:category/products/:id"
                element={
                  <CustomerOnly>
                    <ProductsDetails />
                  </CustomerOnly>
                }
              />
              <Route
                path="/category/:category"
                element={
                  <CustomerOnly>
                    <Categorypage />
                  </CustomerOnly>
                }
              />
              <Route
                path="/products"
                element={
                  <CustomerOnly>
                    <Allproducts />
                  </CustomerOnly>
                }
              />
              <Route path="/" element={<Header />} />
              <Route path="/" element={<Footer />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AnimatePresence>
        </AuthProvider>
      </cartContext.Provider>
    </div>
  );
}

export default App;
