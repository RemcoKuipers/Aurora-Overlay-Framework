import {useEffect, useRef} from "react";
import type {PointerEvent, RefObject} from "react";

import {useEditorStore} from "../store/useEditorStore.ts";
import {snapToGrid} from "../utils/snapToGrid.ts";
import type {CanvasInteraction} from "../model/CanvasInteraction.ts";
import type {ResizeDirection} from "../model/ResizeDirection.ts";

type ResizeState = {
    instanceId: string;
    direction: ResizeDirection;

    startPointerX: number;
    startPointerY: number;

    startWidgetX: number;
    startWidgetY: number;

    startWidth: number;
    startHeight: number;

    stageWidth: number;
    stageHeight: number;
};

type PendingResizeBounds = {
    instanceId: string;
    x: number;
    y: number;
    width: number;
    height: number;
};

const CANVAS_WIDTH = 1920;
const CANVAS_HEIGHT = 1080;

const MIN_WIDTH = 40;
const MIN_HEIGHT = 40;

export function useWidgetResize(
    interactionRef: RefObject<CanvasInteraction>
) {
    const project = useEditorStore(
        (state) => state.project
    );

    const canvasSettings = useEditorStore(
        (state) => state.canvasSettings
    );

    const updateWidgetBounds = useEditorStore(
        (state) => state.updateWidgetBounds
    );

    const activeScene = project.scenes[0];

    const resizeRef = useRef<ResizeState | null>(null);

    const resizeFrameRef = useRef<number | null>(null);

    const pendingResizeBoundsRef =
        useRef<PendingResizeBounds | null>(null);

    function handleResizePointerDown(
        event: PointerEvent<HTMLDivElement>,
        instanceId: string,
        direction: ResizeDirection
    ) {
        if (event.button !== 0) {
            return;
        }

        event.stopPropagation();

        // Voorkom gelijktijdig dragging en resizing
        if (interactionRef.current !== "idle") {
            return;
        }

        const instance = activeScene?.widgetInstances.find(
            (instance) => instance.id === instanceId
        );

        const stage = event.currentTarget.closest(
            ".canvas-stage"
        );

        if (!instance || !(stage instanceof HTMLElement)) {
            return;
        }

        // Prevent resizing locked widgets.
        if (instance.locked) {
            return;
        }

        const stageRect = stage.getBoundingClientRect();

        if (
            stageRect.width === 0 ||
            stageRect.height === 0
        ) {
            return;
        }

        // Bewaar de oorspronkelijke afmetingen
        resizeRef.current = {
            instanceId,
            direction,

            startPointerX: event.clientX,
            startPointerY: event.clientY,

            startWidgetX: instance.position.x,
            startWidgetY: instance.position.y,

            startWidth: instance.size.width,
            startHeight: instance.size.height,

            stageWidth: stageRect.width,
            stageHeight: stageRect.height,
        };

        // Markeer de actieve interactie
        interactionRef.current = "resizing";

        // Blijf pointer-events ontvangen
        event.currentTarget.setPointerCapture(
            event.pointerId
        );
    }

    function handleResizePointerMove(
        event: PointerEvent<HTMLDivElement>
    ) {
        if (interactionRef.current !== "resizing") {
            return;
        }

        const resize = resizeRef.current;

        if (!resize) {
            return;
        }

        if (event.buttons !== 1) {
            handleResizePointerCancel();
            return;
        }

        // Bereken de muisverplaatsing
        const deltaX =
            event.clientX - resize.startPointerX;

        const deltaY =
            event.clientY - resize.startPointerY;

        // Zet schermpixels om naar virtuele Canvas-pixels
        const scaleX =
            CANVAS_WIDTH / resize.stageWidth;

        const scaleY =
            CANVAS_HEIGHT / resize.stageHeight;

        // Bereken de nieuwe afmetingen
        const isWest = resize.direction.includes("w");
        const isEast = resize.direction.includes("e");

        const horizontalDelta = Math.round(deltaX * scaleX);

        const newWidth = isWest
            ? resize.startWidth - horizontalDelta
            : isEast
                ? resize.startWidth + horizontalDelta
                : resize.startWidth;

        const isNorth = resize.direction.includes("n");
        const isSouth = resize.direction.includes("s");

        const verticalDelta = Math.round(deltaY * scaleY);

        const newHeight = isNorth
            ? resize.startHeight - verticalDelta
            : isSouth
                ? resize.startHeight + verticalDelta
                : resize.startHeight;

        // Voorkom te kleine widgets
        const constrainedWidth = Math.max(
            MIN_WIDTH,
            newWidth
        );

        const constrainedHeight = Math.max(
            MIN_HEIGHT,
            newHeight
        );

        // Pas eventueel Snap to Grid toe
        const finalWidth = canvasSettings.snapToGrid
            ? Math.max(
                MIN_WIDTH,
                snapToGrid(
                    constrainedWidth,
                    canvasSettings.gridSize
                )
            )
            : constrainedWidth;

        const finalHeight = canvasSettings.snapToGrid
            ? Math.max(
                MIN_HEIGHT,
                snapToGrid(
                    constrainedHeight,
                    canvasSettings.gridSize
                )
            )
            : constrainedHeight;

        const finalX = isWest
            ? resize.startWidgetX + resize.startWidth - finalWidth
            : resize.startWidgetX;

        const finalY = isNorth
            ? resize.startWidgetY + resize.startHeight - finalHeight
            : resize.startWidgetY;


        // Bewaar de meest recente positie en afmetingen
        pendingResizeBoundsRef.current = {
            instanceId: resize.instanceId,
            x: finalX,
            y: finalY,
            width: finalWidth,
            height: finalHeight,
        };

        // Voorkom meerdere updates binnen hetzelfde frame
        if (resizeFrameRef.current !== null) {
            return;
        }

        resizeFrameRef.current = requestAnimationFrame(() => {
            resizeFrameRef.current = null;

            const pendingBounds = pendingResizeBoundsRef.current;
            pendingResizeBoundsRef.current = null;

            if (
                !pendingBounds ||
                interactionRef.current !== "resizing"
            ) {
                return;
            }

            updateWidgetBounds(
                pendingBounds.instanceId,
                pendingBounds.x,
                pendingBounds.y,
                pendingBounds.width,
                pendingBounds.height
            );
        });
    }

    function handleResizePointerUp(
        event: PointerEvent<HTMLDivElement>
    ) {
        if (interactionRef.current !== "resizing") {
            return;
        }

        if (resizeFrameRef.current !== null) {
            cancelAnimationFrame(resizeFrameRef.current);
            resizeFrameRef.current = null;
        }

        const pendingBounds = pendingResizeBoundsRef.current;
        pendingResizeBoundsRef.current = null;

        resizeRef.current = null;
        interactionRef.current = "idle";

        if (pendingBounds) {
            updateWidgetBounds(
                pendingBounds.instanceId,
                pendingBounds.x,
                pendingBounds.y,
                pendingBounds.width,
                pendingBounds.height
            );
        }

        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }
    }

    function handleResizePointerCancel() {
        if (resizeFrameRef.current !== null) {
            cancelAnimationFrame(
                resizeFrameRef.current
            );

            resizeFrameRef.current = null;
        }

        pendingResizeBoundsRef.current = null;
        resizeRef.current = null;

        if (interactionRef.current === "resizing") {
            interactionRef.current = "idle";
        }
    }

    // Cleanup wanneer de component verdwijnt
    useEffect(() => {
        return () => {
            if (resizeFrameRef.current !== null) {
                cancelAnimationFrame(
                    resizeFrameRef.current
                );

                resizeFrameRef.current = null;
            }

            pendingResizeBoundsRef.current = null;
            resizeRef.current = null;

            if (
                interactionRef.current === "resizing"
            ) {
                interactionRef.current = "idle";
            }
        };
    }, [interactionRef]);

    return {
        handleResizePointerDown,
        handleResizePointerMove,
        handleResizePointerUp,
        handleResizePointerCancel,
    };
}