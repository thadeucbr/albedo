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
  const vrmMixerRef = useRef<THREE.AnimationMixer | null>(null);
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
        vrmMixerRef.current = new THREE.AnimationMixer(vrm.scene);

        const captureBase = (name: string) => {
          const node = vrm.humanoid?.getNormalizedBoneNode(name);
          if (node) {
            baseRotations.set(name, node.rotation.clone());
          }
        };

        captureBase("hips");
        captureBase("spine");
        captureBase("chest");
        captureBase("upperChest");
        captureBase("neck");
        captureBase("head");
        captureBase("leftShoulder");
        captureBase("rightShoulder");
        captureBase("leftUpperArm");
        captureBase("rightUpperArm");
        captureBase("leftLowerArm");
        captureBase("rightLowerArm");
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

    const applyBodyPose = (elapsed: number, talking: boolean) => {
      if (!currentVrm?.humanoid) {
        return;
      }

      const time = elapsed;
      const hipsNode = currentVrm.humanoid.getNormalizedBoneNode("hips");
      const spineNode = currentVrm.humanoid.getNormalizedBoneNode("spine");
      const neckNode = currentVrm.humanoid.getNormalizedBoneNode("neck");
      const headNode = currentVrm.humanoid.getNormalizedBoneNode("head");
      const leftUpperArm = currentVrm.humanoid.getNormalizedBoneNode("leftUpperArm");
      const rightUpperArm = currentVrm.humanoid.getNormalizedBoneNode("rightUpperArm");

      const breatheWave = Math.sin(time * 0.5);
      const heartWave = Math.sin(time * 2) * breatheWave;
      const baseSway = breatheWave * 0.01;
      const armFloatZ = heartWave * 0.005;
      const armFloatX = breatheWave * 0.01;
      const headNod = talking ? Math.sin(time * 6.5) * 0.08 : 0;
      const headShake = talking ? Math.sin(time * 9.2 + 1.1) * 0.05 : 0;
      const neckTwist = talking ? Math.sin(time * 7.8 + 0.3) * 0.04 : 0;

      if (leftUpperArm) {
        const base = baseRotations.get("leftUpperArm");
        leftUpperArm.rotation.z = -1.2 + armFloatZ;
        leftUpperArm.rotation.x = (base?.x ?? leftUpperArm.rotation.x) + armFloatX;
      }

      if (rightUpperArm) {
        const base = baseRotations.get("rightUpperArm");
        rightUpperArm.rotation.z = 1.2 + armFloatZ;
        rightUpperArm.rotation.x = (base?.x ?? rightUpperArm.rotation.x) + armFloatX;
      }

      if (hipsNode) {
        const base = baseRotations.get("hips");
        if (base) {
          hipsNode.rotation.y = base.y + baseSway;
          hipsNode.rotation.z = base.z + baseSway;
        }
      }

      if (spineNode) {
        const base = baseRotations.get("spine");
        if (base) {
          spineNode.rotation.y = base.y + baseSway;
          spineNode.rotation.z = base.z + baseSway;
        }
      }

      if (neckNode) {
        const base = baseRotations.get("neck");
        if (base) {
          neckNode.rotation.x = base.x + headNod * 0.4;
          neckNode.rotation.y = base.y + neckTwist + headShake * 0.4;
          neckNode.rotation.z = base.z;
        }
      }

      if (headNode) {
        const base = baseRotations.get("head");
        if (base) {
          headNode.rotation.x = base.x + headNod;
          headNode.rotation.y = base.y + headShake;
          headNode.rotation.z = base.z;
        }
      }
    };

    const clearMouthBlendshapes = () => {
      const manager = currentVrm?.expressionManager ?? currentVrm?.blendShapeProxy;
      if (!manager || !("setValue" in manager)) {
        return;
      }

      manager.setValue("aa", 0.0);
    };

    const applyTalkingBlendshapes = (elapsed: number) => {
      const manager = currentVrm?.expressionManager ?? currentVrm?.blendShapeProxy;
      if (!manager || !("setValue" in manager)) {
        return;
      }

      const mouthOpen = (Math.sin(elapsed * 15) + 1) / 2;
      manager.setValue("aa", mouthOpen);
    };

    const animate = () => {
      const delta = clock.getDelta();
      const elapsed = clock.getElapsedTime();
      if (currentVrm) {
        applyBodyPose(elapsed, isTalkingRef.current);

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
        vrmMixerRef.current?.update(delta);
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
