import React, {lazy, Suspense, useContext, useEffect, useState} from "react";
import {Fade} from "react-reveal";
import emoji from "react-easy-emoji";
import "./Greeting.scss";
import SocialMedia from "../../components/socialMedia/SocialMedia";
import Button from "../../components/button/Button";
import {greeting} from "../../Portfolio";
import StyleContext from "../../contexts/StyleContext";

const ImmersiveHeroScene = lazy(() =>
  import("../../components/scene/ImmersiveHeroScene")
);

export default function Greeting() {
  const {isDark} = useContext(StyleContext);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setPrefersReducedMotion(mediaQuery.matches);

    updatePreference();

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener("change", updatePreference);
      return () => mediaQuery.removeEventListener("change", updatePreference);
    }

    mediaQuery.addListener(updatePreference);
    return () => mediaQuery.removeListener(updatePreference);
  }, []);

  if (!greeting.displayGreeting) {
    return null;
  }

  return (
    <Fade bottom duration={1000} distance="40px">
      <div className="greet-main" id="greeting">
        <div className="greeting-main">
          <div className="greeting-text-div">
            <div>
              <h1
                className={isDark ? "dark-mode greeting-text" : "greeting-text"}
              >
                {" "}
                {greeting.title}{" "}
                <span className="wave-emoji">{emoji("👋")}</span>
              </h1>
              <p
                className={
                  isDark
                    ? "dark-mode greeting-text-p"
                    : "greeting-text-p subTitle"
                }
              >
                {greeting.subTitle}
              </p>
              <SocialMedia />
              <div className="button-greeting-div">
                <Button text="Contact me" href="#contact" />
                {greeting.resumeLink && (
                  <a
                    href={require("./resume.pdf")}
                    download="Resume.pdf"
                    className="download-link-button"
                  >
                    <Button text="Download my resume" />
                  </a>
                )}
              </div>
            </div>
          </div>
          <div className="greeting-image-div greeting-image-div--immersive">
            {prefersReducedMotion ? (
              <img
                alt="Illustration of a developer at work"
                src={require("../../assets/images/manOnTable.svg")}
              />
            ) : (
              <Suspense
                fallback={
                  <div className="hero-scene-loading" aria-live="polite">
                    Preparing the 3D experience…
                  </div>
                }
              >
                <ImmersiveHeroScene isDark={isDark} />
              </Suspense>
            )}
          </div>
        </div>
      </div>
    </Fade>
  );
}
