"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader";
import { VRM, VRMLoaderPlugin, VRMUtils } from "@pixiv/three-vrm";

type Avatar3DProps = {
  isTalking?: boolean;
};

export function Avatar3D({ isTalking = false }: Avatar3DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const frameRef = useRef<number | null>(null);
  const isTalkingRef = useRef(false);
  const wasTalkingRef = useRef(false);

  useEffect(() => {
    isTalkingRef.current = isTalking;
  }, [isTalking]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    camera.position.set(0, 1.55, 2.05);
    camera.lookAt(0, 1.45, 0);

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);

    const hemisphereLight = new THREE.HemisphereLight(0xffffff, 0x2b2b2b, 1.0);
    hemisphereLight.position.set(0, 1, 0);
    const directionalLight = new THREE.DirectionalLight(0xffffff, 1.1);
    directionalLight.position.set(1.2, 2.4, 2.6);
    directionalLight.target.position.set(0, 1.1, 0);
    scene.add(hemisphereLight, directionalLight, directionalLight.target);

    let currentVrm: VRM | null = null;
    const baseRotations = new Map<string, THREE.Euler>();
    const loader = new GLTFLoader();
    loader.register((parser) => new VRMLoaderPlugin(parser));
    loader.load(
      "/models/albedo.vrm",
      (gltf) => {
        const vrm = gltf.userData.vrm as VRM;
        VRMUtils.rotateVRM0(vrm);
        scene.add(vrm.scene);
        currentVrm = vrm;

        const captureBase = (name: string) => {
          const node = vrm.humanoid?.getNormalizedBoneNode(name);
          if (node) {
            baseRotations.set(name, node.rotation.clone());
          }
        };

        captureBase("chest");
        captureBase("upperChest");
        captureBase("neck");
        captureBase("hips");
        captureBase("leftShoulder");
        captureBase("rightShoulder");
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

    const clock = new THREE.Clock();
    let blinkUntil = 0;
    let nextBlinkTime = 2.5 + Math.random();

    const applyBlink = (value: number) => {
      const manager = currentVrm?.expressionManager ?? currentVrm?.blendShapeProxy;
      if (!manager || !("setValue" in manager)) {
        return;
      }

      manager.setValue("blink", value);
      manager.setValue("blink_l", value);
      manager.setValue("blink_r", value);
      manager.setValue("Blink", value);
    };

    const applyIdlePose = (elapsed: number) => {
      if (!currentVrm?.humanoid) {
        return;
      }

      const chestNode =
        currentVrm.humanoid.getNormalizedBoneNode("chest") ??
        currentVrm.humanoid.getNormalizedBoneNode("upperChest") ??
        currentVrm.humanoid.getNormalizedBoneNode("neck");
      const hipsNode = currentVrm.humanoid.getNormalizedBoneNode("hips");
      const leftShoulder = currentVrm.humanoid.getNormalizedBoneNode("leftShoulder");
      const rightShoulder = currentVrm.humanoid.getNormalizedBoneNode("rightShoulder");

      const breath = Math.sin(elapsed * 0.8) * 0.04;
      const sway = Math.sin(elapsed * 0.6 + 1.4) * 0.02;
      const counterSway = Math.cos(elapsed * 0.6) * 0.015;

      if (chestNode) {
        const base =
          baseRotations.get("chest") ??
          baseRotations.get("upperChest") ??
          baseRotations.get("neck");
        if (base) {
          chestNode.rotation.x = base.x + breath;
          chestNode.rotation.z = base.z + sway;
        }
      }

      if (hipsNode) {
        const base = baseRotations.get("hips");
        if (base) {
          hipsNode.rotation.y = base.y + counterSway;
        }
      }

      if (leftShoulder) {
        const base = baseRotations.get("leftShoulder");
        if (base) {
          leftShoulder.rotation.z = base.z + sway * 0.6;
        }
      }

      if (rightShoulder) {
        const base = baseRotations.get("rightShoulder");
        if (base) {
          rightShoulder.rotation.z = base.z - sway * 0.6;
        }
      }
    };

    const setMouthBlendshapes = (values: Record<string, number>) => {
      const manager = currentVrm?.expressionManager ?? currentVrm?.blendShapeProxy;
      if (!manager || !("setValue" in manager)) {
        return;
      }

      Object.entries(values).forEach(([key, value]) => {
        manager.setValue(key, value);
      });
    };

    const clearMouthBlendshapes = () => {
      setMouthBlendshapes({
        aa: 0.0,
        ee: 0.0,
        ih: 0.0,
        oh: 0.0,
        ou: 0.0,
        A: 0.0,
        E: 0.0,
        I: 0.0,
        O: 0.0,
        U: 0.0
      });
    };

    const applyTalkingBlendshapes = (elapsed: number) => {
      const mouthShapes = ["aa", "ee", "ih", "oh", "ou"] as const;
      const index = Math.floor(elapsed * 18) % mouthShapes.length;
      const intensity = 0.2 + Math.abs(Math.sin(elapsed * 14)) * 0.7;
      const values: Record<string, number> = {
        aa: 0.0,
        ee: 0.0,
        ih: 0.0,
        oh: 0.0,
        ou: 0.0
      };

      values[mouthShapes[index]] = intensity;
      setMouthBlendshapes(values);
    };

    const animate = () => {
      const delta = clock.getDelta();
      const elapsed = clock.getElapsedTime();
      if (currentVrm) {
        applyIdlePose(elapsed);

        if (elapsed >= nextBlinkTime) {
          blinkUntil = elapsed + 0.12;
          nextBlinkTime = elapsed + 3 + Math.random();
        }

        const blinkValue = elapsed <= blinkUntil ? 1 : 0;
        applyBlink(blinkValue);

        if (isTalkingRef.current) {
          applyTalkingBlendshapes(elapsed);
          wasTalkingRef.current = true;
        } else if (wasTalkingRef.current) {
          clearMouthBlendshapes();
          wasTalkingRef.current = false;
        }
        currentVrm.update(delta);
      }
      renderer.render(scene, camera);
      frameRef.current = requestAnimationFrame(animate);
    };

    frameRef.current = requestAnimationFrame(animate);

    return () => {
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current);
      }
      window.removeEventListener("resize", resizeRenderer);
      renderer.dispose();
    };
  }, []);

  return <canvas ref={canvasRef} className="h-full w-full" />;
}
