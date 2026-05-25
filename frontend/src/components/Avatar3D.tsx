"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader";
import { VRM, VRMLoaderPlugin, VRMUtils } from "@pixiv/three-vrm";
import { useVRMAnimation } from "../hooks/useVRMAnimation";

type Avatar3DProps = {
  isTalking?: boolean;
  mood?: string;
};

const FINGER_NAMES = ["Thumb", "Index", "Middle", "Ring", "Little"];

export function Avatar3D({ isTalking = false, mood = "neutral" }: Avatar3DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [currentVrm, setCurrentVrm] = useState<VRM | null>(null);

  useVRMAnimation(currentVrm, isTalking, mood);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    camera.position.set(0, 1.4, 2.15);
    camera.lookAt(0, 1.3, 0);

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);

    const hemisphereLight = new THREE.HemisphereLight(0xffffff, 0x2b2b2b, 1.1);
    hemisphereLight.position.set(0, 1, 0);
    const directionalLight = new THREE.DirectionalLight(0xffffff, 1.25);
    directionalLight.position.set(1.6, 2.3, 2.2);
    directionalLight.target.position.set(0, 1.25, 0);
    const rimLight = new THREE.DirectionalLight(0xbac7ff, 0.55);
    rimLight.position.set(-1.6, 2.1, -1.4);
    rimLight.target.position.set(0, 1.2, 0);
    scene.add(
      hemisphereLight,
      directionalLight,
      directionalLight.target,
      rimLight,
      rimLight.target
    );

    const loader = new GLTFLoader();
    loader.register((parser) => new VRMLoaderPlugin(parser));
    loader.load(
      "/models/albedo.vrm",
      (gltf) => {
        const vrm = gltf.userData.vrm as VRM;
        VRMUtils.rotateVRM0(vrm);
        scene.add(vrm.scene);
        setCurrentVrm(vrm);
      },
      undefined,
      (error) => {
        console.error("Failed to load VRM model", error);
      }
    );

    const resizeRenderer = () => {
      const parent = canvas.parentElement;
      const width = parent?.clientWidth ?? window.innerWidth;
      const height = parent?.clientHeight ?? window.innerHeight;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };

    resizeRenderer();
    window.addEventListener("resize", resizeRenderer);

    renderer.setAnimationLoop(() => {
      renderer.render(scene, camera);
    });

    return () => {
      renderer.setAnimationLoop(null);
      window.removeEventListener("resize", resizeRenderer);
      renderer.dispose();
    };
  }, []);

  return <canvas ref={canvasRef} className="h-full w-full" />;
}
