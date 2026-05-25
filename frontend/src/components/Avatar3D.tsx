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

      const hipsNode = currentVrm.humanoid.getNormalizedBoneNode("hips");
      const spineNode = currentVrm.humanoid.getNormalizedBoneNode("spine");
      const chestNode =
        currentVrm.humanoid.getNormalizedBoneNode("upperChest") ??
        currentVrm.humanoid.getNormalizedBoneNode("chest");
      const neckNode = currentVrm.humanoid.getNormalizedBoneNode("neck");
      const headNode = currentVrm.humanoid.getNormalizedBoneNode("head");
      const leftShoulder = currentVrm.humanoid.getNormalizedBoneNode("leftShoulder");
      const rightShoulder = currentVrm.humanoid.getNormalizedBoneNode("rightShoulder");
      const leftUpperArm = currentVrm.humanoid.getNormalizedBoneNode("leftUpperArm");
      const rightUpperArm = currentVrm.humanoid.getNormalizedBoneNode("rightUpperArm");
      const leftLowerArm = currentVrm.humanoid.getNormalizedBoneNode("leftLowerArm");
      const rightLowerArm = currentVrm.humanoid.getNormalizedBoneNode("rightLowerArm");

      const basePose = Math.sin(elapsed * 0.5) * 0.1;
      const sway = Math.sin(elapsed * 0.6 + 1.4) * 0.03;
      const counterSway = Math.cos(elapsed * 0.6) * 0.02;
      const headDrift = Math.sin(elapsed * 0.7 + 0.9) * 0.05;
      const neckDrift = Math.sin(elapsed * 0.65 + 0.4) * 0.04;
      const armFloat = Math.sin(elapsed * 0.55 + 1.8) * 0.12;
      const forearmFloat = Math.sin(elapsed * 0.7 + 2.2) * 0.06;

      const headNod = talking ? Math.sin(elapsed * 6.5) * 0.08 : 0;
      const headShake = talking ? Math.sin(elapsed * 9.2 + 1.1) * 0.05 : 0;
      const shoulderPulse = talking ? Math.sin(elapsed * 10.5 + 0.7) * 0.06 : 0;
      const neckTwist = talking ? Math.sin(elapsed * 7.8 + 0.3) * 0.04 : 0;

      if (hipsNode) {
        const base = baseRotations.get("hips");
        if (base) {
          hipsNode.rotation.x = base.x + basePose * 0.15;
          hipsNode.rotation.y = base.y + counterSway;
          hipsNode.rotation.z = base.z + sway * 0.35;
        }
      }

      if (spineNode) {
        const base = baseRotations.get("spine");
        if (base) {
          spineNode.rotation.x = base.x + basePose * 0.25;
          spineNode.rotation.z = base.z + sway * 0.25;
        }
      }

      if (chestNode) {
        const base =
          baseRotations.get("upperChest") ??
          baseRotations.get("chest");
        if (base) {
          chestNode.rotation.x = base.x + basePose * 0.2;
          chestNode.rotation.z = base.z + sway * 0.35;
        }
      }

      if (neckNode) {
        const base = baseRotations.get("neck");
        if (base) {
          neckNode.rotation.x = base.x + neckDrift + headNod * 0.4;
          neckNode.rotation.y = base.y + neckTwist + headShake * 0.4;
          neckNode.rotation.z = base.z + sway * 0.2;
        }
      }

      if (headNode) {
        const base = baseRotations.get("head");
        if (base) {
          headNode.rotation.x = base.x + headDrift + headNod;
          headNode.rotation.y = base.y + headShake;
          headNode.rotation.z = base.z + sway * 0.2;
        }
      }

      if (leftShoulder) {
        const base = baseRotations.get("leftShoulder");
        if (base) {
          leftShoulder.rotation.z = base.z + sway * 0.4 + shoulderPulse * 0.6;
        }
      }

      if (rightShoulder) {
        const base = baseRotations.get("rightShoulder");
        if (base) {
          rightShoulder.rotation.z = base.z - sway * 0.4 - shoulderPulse * 0.6;
        }
      }

      if (leftUpperArm) {
        const base = baseRotations.get("leftUpperArm");
        if (base) {
          leftUpperArm.rotation.z = base.z + armFloat * 0.35;
          leftUpperArm.rotation.x = base.x + basePose * 0.1;
        }
      }

      if (rightUpperArm) {
        const base = baseRotations.get("rightUpperArm");
        if (base) {
          rightUpperArm.rotation.z = base.z - armFloat * 0.35;
          rightUpperArm.rotation.x = base.x + basePose * 0.1;
        }
      }

      if (leftLowerArm) {
        const base = baseRotations.get("leftLowerArm");
        if (base) {
          leftLowerArm.rotation.x = base.x + forearmFloat * 0.25;
        }
      }

      if (rightLowerArm) {
        const base = baseRotations.get("rightLowerArm");
        if (base) {
          rightLowerArm.rotation.x = base.x + forearmFloat * 0.25;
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
