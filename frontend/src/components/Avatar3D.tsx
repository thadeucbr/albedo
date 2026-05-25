"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader";
import { VRM, VRMLoaderPlugin, VRMUtils } from "@pixiv/three-vrm";
import { useVRMAnimation } from "../hooks/useVRMAnimation";

type Avatar3DProps = {
  isTalking?: boolean;
  mood?: string;
  audioData?: string | null;
};

export function Avatar3D({ isTalking = false, mood = "neutral", audioData }: Avatar3DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [currentVrm, setCurrentVrm] = useState<VRM | null>(null);

  useVRMAnimation(currentVrm, isTalking, mood, audioData);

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
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
    
    const keyLight = new THREE.DirectionalLight(0xfff5e6, 0.5);
    keyLight.position.set(2, 2, 2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    
    const rimLight = new THREE.DirectionalLight(0xaabbff, 0.4);
    rimLight.position.set(-2, 3, -3);
    rimLight.target.position.set(0, 1.2, 0);
    
    scene.add(
      ambientLight,
      keyLight,
      keyLight.target,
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
