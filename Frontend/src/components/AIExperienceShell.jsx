import { motion, MotionConfig, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Check, Sparkles } from "lucide-react";

import "./AIExperience.css";

export default function AIExperienceShell({
  icon: Icon,
  eyebrow,
  title,
  description,
  introduction,
  capabilities,
  children,
}) {
  const reduceMotion = useReducedMotion();
  const initial = reduceMotion ? false : { opacity: 0, y: 14 };

  return (
    <MotionConfig reducedMotion="user">
      <div className="ai-experience-page">
        <div className="ai-experience-content">
          <motion.section
            aria-labelledby="ai-page-title"
            className="ai-hero"
            initial={initial}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, ease: "easeOut" }}
          >
            <div className="ai-hero-grid" aria-hidden="true" />
            <div className="ai-hero-glow ai-hero-glow--one" aria-hidden="true" />
            <div className="ai-hero-glow ai-hero-glow--two" aria-hidden="true" />

            <div className="ai-hero-top">
              <div className="ai-hero-copy">
                <div className="ai-hero-kicker">
                  <span className="ai-hero-live" aria-hidden="true" />
                  <Sparkles size={13} aria-hidden="true" />
                  <span>{eyebrow}</span>
                </div>
                <h1 id="ai-page-title" className="ai-hero-title">{title}</h1>
                <p className="ai-hero-description">{description}</p>
                <p className="ai-hero-introduction">{introduction}</p>
              </div>

              <div className="ai-hero-visual" aria-hidden="true">
                <div className="ai-hero-orbit ai-hero-orbit--outer" />
                <div className="ai-hero-orbit ai-hero-orbit--inner" />
                <div className="ai-hero-core">
                  <Icon size={34} strokeWidth={1.7} />
                </div>
                <span className="ai-hero-node ai-hero-node--one"><Sparkles size={13} /></span>
                <span className="ai-hero-node ai-hero-node--two"><ArrowUpRight size={14} /></span>
                <span className="ai-hero-visual-label">READYTECH INTELLIGENCE</span>
              </div>
            </div>

            <div className="ai-hero-capabilities">
              {capabilities.map((capability) => (
                <div className="ai-capability" key={capability}>
                  <span className="ai-capability-check"><Check size={12} strokeWidth={2.5} /></span>
                  <span>{capability}</span>
                </div>
              ))}
            </div>
          </motion.section>

          <motion.div
            className="ai-workspace"
            initial={initial}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, delay: reduceMotion ? 0 : 0.08, ease: "easeOut" }}
          >
            {children}
          </motion.div>
        </div>
      </div>
    </MotionConfig>
  );
}
