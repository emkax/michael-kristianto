"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { supportsWebGL, useSceneSettings } from "./useSceneSettings";
import type { SiteView } from "@/content/view";
import type { mountSculpture } from "./sculptureRenderer";

const exhibits = [
  { name: "Neural portrait", poster: "/scenes/0.jpg" },
  { name: "Latent manifold", poster: "/scenes/1.webp" },
  { name: "Tensor field", poster: "/scenes/2.webp" },
];

export function Sculpture({ settings }: { settings: SiteView["site"]["three"] }) {
  const [index, setIndex] = useState(0);
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<ReturnType<typeof mountSculpture> | null>(null);
  const selected = useRef(0);
  const { active, low, motion } = useSceneSettings(settings);
  const { interactive } = settings;
  useEffect(() => {
    const node = host.current;
    if (!node || !active || !supportsWebGL()) return;
    const controller = new AbortController();
    const { signal } = controller;
    const stop = () => {
      controller.abort();
      scene.current?.dispose();
      scene.current = null;
      delete node.dataset.ready;
    };
    async function start() {
      if (!node) return;
      try {
        const [{ mountSculpture }, data] = await Promise.all([
          import("./sculptureRenderer"),
          fetch("/portrait.bin", { signal }).then((response) => {
            if (!response.ok) throw Error("Portrait mesh unavailable");
            return response.arrayBuffer();
          }),
        ]);
        if (signal.aborted) return;
        scene.current = mountSculpture(node, data, {
          low,
          interactive,
          full: motion === "full",
        });
        if (selected.current) scene.current.select(selected.current);
        const canvas = node.querySelector("canvas");
        canvas?.addEventListener("webglcontextlost", () => { delete node.dataset.ready; }, { signal });
        canvas?.addEventListener("webglcontextrestored", () => { node.dataset.ready = "true"; }, { signal });
        node.dataset.ready = "true";
      } catch {
        // The selected render also works with no GPU or a failed mesh request.
        if (!signal.aborted) stop();
      }
    }
    void start();
    return stop;
  }, [active, low, motion, interactive]);

  function step(delta: number) {
    const next = (selected.current + delta + exhibits.length) % exhibits.length;
    scene.current?.select(next);
    selected.current = next;
    setIndex(next);
  }

  return (
    <>
      <div className="sculpture" data-interactive={interactive && motion === "full"} aria-hidden="true">
        <div ref={host} className="sculpture-live" />
        <div className="sculpture-still" style={{ backgroundImage: `url(${exhibits[index].poster})` }} />
      </div>
      <div className="exhibit" role="group" aria-label="3D sculptures">
        <div className="exhibit-caption" aria-live="polite" aria-atomic="true">
          <span className="exhibit-no">Fig. 0{index + 1}</span>
          <span className="exhibit-line" />
          <span key={index}>{exhibits[index].name}</span>
        </div>
        <button type="button" aria-label="Previous sculpture" onClick={() => step(-1)}>
          <ArrowLeft aria-hidden="true" />
        </button>
        <button type="button" aria-label="Next sculpture" onClick={() => step(1)}>
          <ArrowRight aria-hidden="true" />
        </button>
      </div>
    </>
  );
}
