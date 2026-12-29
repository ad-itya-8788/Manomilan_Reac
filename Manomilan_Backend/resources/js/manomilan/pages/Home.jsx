import WebsiteForms from "../components/WebsiteForms";
import Hero from "../components/Hero.jsx";
import MelavaBanner from "../components/MelavaBanner.jsx";
import WhyChoose from "../components/WhyChoose.jsx";
import HomeSuccessStories from "../components/HomeSuccessStories.jsx";
import Committee from "../components/Committee.jsx";
import Gallery from "../components/Gallery.jsx";
import DowntimeNotice from "../website/DowntimeNotice.jsx";
import "../styles/home-refinements.css";

export default function Home() {
  return (
    <div className="mm-home">
      <DowntimeNotice placement="home" />
      <main>
        <Hero />
        <WebsiteForms />
        <MelavaBanner />
        <WhyChoose />
        <HomeSuccessStories />
        <Committee />
        <Gallery />
      </main>
    </div>
  );
}
