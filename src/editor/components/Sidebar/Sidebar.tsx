import "./Sidebar.css";
import {WidgetLibrary} from "./WidgetLibrary/WidgetLibrary.tsx";
import {LayersPanel} from "../LayersPanel/LayersPanel.tsx";


export function Sidebar() {
    return (
        <aside className="sidebar">
            <WidgetLibrary />
            <LayersPanel/>
        </aside>
    );
}