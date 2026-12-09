import {create} from "zustand";
import type {Project} from "../../project/model/Project.ts";
import {createDemoProject} from "../data/createDemoProject.ts";
import type {CanvasSettings} from "../model/CanvasSettings.ts";
import type {WidgetType} from "../../widgets/model/WidgetType.ts";
import {createWidget} from "../../widgets/factory/WidgetFactory.ts";
import {createWidgetInstance} from "../../widgets/factory/WidgetInstanceFactory.ts";

interface EditorState {
    project: Project;
    canvasSettings: CanvasSettings;
    setShowGrid: (enabled: boolean) => void;
    setSnapToGrid: (enabled: boolean) => void;
    setGridSize: (size: number) => void;
    selectedWidgetInstanceId: string | null;
    toggleWidgetVisibility: (instanceId: string) => void;
    toggleWidgetLock: (instanceId: string) => void;
    moveWidgetForward: (instanceId: string) => void;
    moveWidgetBackward: (instanceId: string) => void;
    selectWidgetInstance: (id: string) => void;
    clearSelection: () => void;

    updateWidgetPosition: (
        instanceId: string,
        x: number,
        y: number
    ) => void;

    updateWidgetSize: (
        instanceId: string,
        width: number,
        height: number
    ) => void;

    updateWidgetBounds: (
        instanceId: string,
        x: number,
        y: number,
        width: number,
        height: number
    ) => void;


    addWidget: (widgetType: WidgetType,
                position?: { x: number, y: number }
    ) => void;
}

function moveWidgetLayer(
    project: Project,
    instanceId: string,
    direction: "forward" | "backward"
): Project {
    const scenes = project.scenes.map((scene) => {
        const instances = scene.widgetInstances;

        const current = instances.find(
            (instance) => instance.id === instanceId
        );

        if (!current) {
            return scene;
        }

        // Sort by layer to determine the visual stacking order.
        const sorted = [...instances].sort(
            (a, b) => a.layer - b.layer
        );

        const currentIndex = sorted.findIndex(
            (instance) => instance.id === instanceId
        );

        const targetIndex = direction === "forward"
            ? currentIndex + 1
            : currentIndex - 1;

        // Keep the widget within the existing layer stack.
        if (targetIndex < 0 || targetIndex >= sorted.length) {
            return scene;
        }

        // Swap the positions of the two widgets in the stack.
        [sorted[currentIndex], sorted[targetIndex]] = [
            sorted[targetIndex],
            sorted[currentIndex],
        ];

        // Normalize layer values to keep them unique.
        const layerById = new Map(
            sorted.map((instance, index) => [
                instance.id,
                index + 1,
            ])
        );

        return {
            ...scene,
            widgetInstances: instances.map((instance) => ({
                ...instance,
                layer: layerById.get(instance.id) ?? instance.layer,
            })),
        };
    });

    return {
        ...project,
        scenes,
    };
}

export const useEditorStore = create<EditorState>((set) => ({
    project: createDemoProject(),

    canvasSettings: {
        showGrid: true,
        snapToGrid: true,
        gridSize: 40,
    },

    setShowGrid: (enabled) =>
        set((state) => ({
            canvasSettings: {
                ...state.canvasSettings,
                showGrid: enabled,
            },
        })),

    setSnapToGrid: (enabled) =>
        set((state) => ({
            canvasSettings: {
                ...state.canvasSettings,
                snapToGrid: enabled,
            },
        })),

    setGridSize: (size) =>
        set((state) => {
            if (!Number.isFinite(size) || size <= 0) {
                return state;
            }

            return {
                canvasSettings: {
                    ...state.canvasSettings,
                    gridSize: size,
                },
            };
        }),

    selectedWidgetInstanceId: null,

    selectWidgetInstance: (id) =>
        set({selectedWidgetInstanceId: id}),

    clearSelection: () =>
        set({selectedWidgetInstanceId: null}),

    updateWidgetPosition: (instanceId, x, y) =>
        set((state) => {
            if (!Number.isFinite(x) || !Number.isFinite(y)) {
                return state;
            }

            const instance = state.project.scenes
                .flatMap((scene) => scene.widgetInstances)
                .find((instance) => instance.id === instanceId);

            // Prevent position changes to locked widgets.
            if (!instance || instance.locked) {
                return state;
            }

            if (
                instance.position.x === x &&
                instance.position.y === y
            ) {
                return state;
            }

            return {
                project: {
                    ...state.project,

                    scenes: state.project.scenes.map((scene) => ({
                        ...scene,

                        widgetInstances: scene.widgetInstances.map((instance) => {
                            if (instance.id !== instanceId) {
                                return instance;
                            }

                            return {
                                ...instance,
                                position: {
                                    x,
                                    y,
                                },
                            };
                        }),
                    })),
                },
            };
        }),

    updateWidgetSize: (instanceId, width, height) =>
        set((state) => {
            // Reject invalid dimensions.
            if (
                !Number.isFinite(width) ||
                !Number.isFinite(height) ||
                width <= 0 ||
                height <= 0
            ) {
                return state;
            }

            // Find the requested widget instance.
            const instance = state.project.scenes
                .flatMap((scene) => scene.widgetInstances)
                .find((instance) => instance.id === instanceId);

            // Prevent updates to missing or locked widgets.
            if (!instance || instance.locked) {
                return state;
            }

            // Skip updates when dimensions have not changed.
            if (
                instance.size.width === width &&
                instance.size.height === height
            ) {
                return state;
            }

            // Update only the requested widget instance.
            return {
                project: {
                    ...state.project,
                    scenes: state.project.scenes.map((scene) => ({
                        ...scene,
                        widgetInstances: scene.widgetInstances.map(
                            (widgetInstance) =>
                                widgetInstance.id === instanceId
                                    ? {
                                        ...widgetInstance,
                                        size: {
                                            width,
                                            height,
                                        },
                                    }
                                    : widgetInstance
                        ),
                    })),
                },
            };
        }),

    updateWidgetBounds: (instanceId, x, y, width, height) =>
        set((state) => {
            // Controleer of alle waarden geldig zijn
            if (
                !Number.isFinite(x) ||
                !Number.isFinite(y) ||
                !Number.isFinite(width) ||
                !Number.isFinite(height) ||
                width <= 0 ||
                height <= 0
            ) {
                return state;
            }

            // Zoek de widgetinstantie
            const instance = state.project.scenes
                .flatMap((scene) => scene.widgetInstances)
                .find((instance) => instance.id === instanceId);

            // Prevent changes to the bounds of locked widgets.
            if (!instance || instance.locked) {
                return state;
            }

            // Voorkom onnodige updates
            if (
                instance.position.x === x &&
                instance.position.y === y &&
                instance.size.width === width &&
                instance.size.height === height
            ) {
                return state;
            }

            // Werk positie en afmetingen tegelijkertijd bij
            return {
                project: {
                    ...state.project,
                    scenes: state.project.scenes.map((scene) => ({
                        ...scene,
                        widgetInstances: scene.widgetInstances.map(
                            (widgetInstance) => {
                                if (widgetInstance.id !== instanceId) {
                                    return widgetInstance;
                                }

                                return {
                                    ...widgetInstance,
                                    position: {
                                        x,
                                        y,
                                    },
                                    size: {
                                        width,
                                        height,
                                    },
                                };
                            }
                        ),
                    })),
                },
            };
        }),

    toggleWidgetVisibility: (instanceId) =>
        set((state) => {
            // Find the widget instance.
            const instance = state.project.scenes
                .flatMap((scene) => scene.widgetInstances)
                .find((instance) => instance.id === instanceId);

            if (!instance) {
                return state;
            }


            // Toggle visibility without mutating existing state.
            return {
                project: {
                    ...state.project,
                    scenes: state.project.scenes.map((scene) => ({
                        ...scene,
                        widgetInstances: scene.widgetInstances.map(
                            (widgetInstance) =>
                                widgetInstance.id === instanceId
                                    ? {
                                        ...widgetInstance,
                                        visible: !widgetInstance.visible,
                                    }
                                    : widgetInstance
                        ),
                    })),
                },
            };
        }),

    toggleWidgetLock: (instanceId) =>
        set((state) => {
            // Find the widget instance.
            const instance = state.project.scenes
                .flatMap((scene) => scene.widgetInstances)
                .find((instance) => instance.id === instanceId);

            if (!instance) {
                return state;
            }

            // Toggle the locked state without mutating the project.
            return {
                project: {
                    ...state.project,
                    scenes: state.project.scenes.map((scene) => ({
                        ...scene,
                        widgetInstances: scene.widgetInstances.map(
                            (widgetInstance) =>
                                widgetInstance.id === instanceId
                                    ? {
                                        ...widgetInstance,
                                        locked: !widgetInstance.locked,
                                    }
                                    : widgetInstance
                        ),
                    })),
                },
            };
        }),

    moveWidgetForward: (instanceId) =>
        set((state) => ({
            project: moveWidgetLayer(
                state.project,
                instanceId,
                "forward"
            ),
        })),

    moveWidgetBackward: (instanceId) =>
        set((state) => ({
            project: moveWidgetLayer(
                state.project,
                instanceId,
                "backward"
            ),
        })),

    addWidget: (widgetType, position?: { x: number; y: number }) => {
        const newWidget = createWidget(widgetType);
        const newInstance = createWidgetInstance(newWidget.id, newWidget.type);

        if (position) {
            newInstance.position = position;
        }

        set((state) => {
            // Get the active scene.
            const activeScene = state.project.scenes[0];

            if (!activeScene) {
                return state;
            }

            // Find the highest layer in the active scene.
            const highestLayer = activeScene.widgetInstances.reduce(
                (highest, instance) => Math.max(highest, instance.layer),
                0
            );

            // Place the new widget above all existing widgets.
            const instanceWithLayer = {
                ...newInstance,
                layer: highestLayer + 1,
            };

            return {
                project: {
                    ...state.project,

                    widgets: [
                        ...state.project.widgets,
                        newWidget,
                    ],

                    scenes: state.project.scenes.map((scene, index) => {
                        if (index !== 0) {
                            return scene;
                        }

                        return {
                            ...scene,
                            widgetInstances: [
                                ...scene.widgetInstances,
                                instanceWithLayer,
                            ],
                        };
                    }),
                },

                selectedWidgetInstanceId: instanceWithLayer.id,
            };
        });
    },
}));
