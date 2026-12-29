import { useEffect, useState } from "react";
import Pagetransition from "./pagetransition";
import Header from "./header";
import Footer from "../footer";
import Productloading from "./slidProduct/productloading";
import HomeHero from "./home/HomeHero";
import FeaturedCategories from "./home/FeaturedCategories";
import BestSellers from "./home/BestSellers";
import WhyUs from "./home/WhyUs";
import {
  getBestSellers,
  getFeaturedCategoriesWithImages,
} from "../services/catalog";

function Home() {
  const [featuredCategories, setFeaturedCategories] = useState([]);
  const [bestSellers, setBestSellers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const fetchHomeData = async () => {
      try {
        const [categoryResults, bestData] = await Promise.all([
          getFeaturedCategoriesWithImages(),
          getBestSellers(8),
        ]);
        if (!active) return;
        setFeaturedCategories(categoryResults);
        setBestSellers(bestData);
      } catch (error) {
        console.error("Failed to load home data:", error);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchHomeData();
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <Header />
      <Pagetransition>
        <div>
          <HomeHero />
          {loading ? (
            <Productloading />
          ) : (
            <>
              <FeaturedCategories categories={featuredCategories} />
              <BestSellers products={bestSellers} />
            </>
          )}
          <WhyUs />
        </div>
      </Pagetransition>
      <Footer />
    </>
  );
}

export default Home;
