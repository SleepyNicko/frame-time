/* Frame Time — ExtendScript Host (ES3 compatible) */

function FRAME_TIME_escapeStr(str) {
    var s = String(str);
    var out = "";
    var i, ch, code;
    for (i = 0; i < s.length; i++) {
        ch = s.charAt(i);
        if (ch === "\\") { out += "\\\\"; }
        else if (ch === "\"") { out += "\\\""; }
        else if (ch === "\n") { out += "\\n"; }
        else if (ch === "\r") { out += "\\r"; }
        else if (ch === "\t") { out += "\\t"; }
        else {
            code = s.charCodeAt(i);
            if (code < 32) {
                out += " ";
            } else {
                out += ch;
            }
        }
    }
    return "\"" + out + "\"";
}

function FRAME_TIME_getDefaultFolder() {
    var folder = new Folder(Folder.userData.fsName + "/Frame_Time");
    if (!folder.exists) {
        folder.create();
    }
    return folder;
}

function FRAME_TIME_getConfigFile() {
    return new File(FRAME_TIME_getDefaultFolder().fsName + "/storage_path.txt");
}

function FRAME_TIME_getDataDir() {
    try {
        var cfg = FRAME_TIME_getConfigFile();
        if (cfg.exists) {
            cfg.encoding = "UTF-8";
            if (cfg.open("r")) {
                var customPath = cfg.read().replace(/^\s+|\s+$/g, "");
                cfg.close();
                if (customPath.length > 0) {
                    var customFolder = new Folder(customPath);
                    if (!customFolder.exists) {
                        customFolder.create();
                    }
                    if (customFolder.exists) {
                        return customFolder.fsName;
                    }
                }
            }
        }
    } catch (e) {}
    return FRAME_TIME_getDefaultFolder().fsName;
}

function FRAME_TIME_getDataFile() {
    return new File(FRAME_TIME_getDataDir() + "/data.json");
}

function FRAME_TIME_chooseDataDir() {
    try {
        var currentDir = FRAME_TIME_getDataDir();
        var picked = Folder.selectDialog("Select folder for Frame Time data & cache");
        if (!picked) {
            return "{\"ok\":false,\"cancelled\":true}";
        }
        var targetFolder = new Folder(picked.fsName);
        if (!targetFolder.exists) {
            targetFolder.create();
        }
        var targetData = new File(targetFolder.fsName + "/data.json");
        var hasExisting = targetData.exists && targetData.length > 2;

        if (!hasExisting) {
            var oldData = new File(currentDir + "/data.json");
            if (oldData.exists) {
                oldData.copy(targetData.fsName);
            }
        }

        var cfg = FRAME_TIME_getConfigFile();
        cfg.encoding = "UTF-8";
        if (cfg.open("w")) {
            cfg.write(targetFolder.fsName);
            cfg.close();
        }

        return "{\"ok\":true,\"path\":" + FRAME_TIME_escapeStr(targetFolder.fsName) + ",\"hasExisting\":" + (hasExisting ? "true" : "false") + "}";
    } catch (err) {
        return "{\"ok\":false,\"error\":" + FRAME_TIME_escapeStr(err.toString()) + "}";
    }
}

function FRAME_TIME_resetDataDir() {
    try {
        var oldData = FRAME_TIME_getDataFile();
        var oldContent = "";
        if (oldData.exists) {
            oldData.encoding = "UTF-8";
            if (oldData.open("r")) {
                oldContent = oldData.read();
                oldData.close();
            }
        }
        var cfg = FRAME_TIME_getConfigFile();
        if (cfg.exists) {
            cfg.remove();
        }
        var defFile = FRAME_TIME_getDataFile();
        if (!defFile.exists && oldContent.length > 2) {
            defFile.encoding = "UTF-8";
            if (defFile.open("w")) {
                defFile.write(oldContent);
                defFile.close();
            }
        }
        return FRAME_TIME_getDataDir();
    } catch (err) {
        return FRAME_TIME_getDefaultFolder().fsName;
    }
}

function FRAME_TIME_openDataDir() {
    try {
        var folder = new Folder(FRAME_TIME_getDataDir());
        if (!folder.exists) {
            folder.create();
        }
        folder.execute();
        return "true";
    } catch (err) {
        return "false";
    }
}

function FRAME_TIME_getSnapshot() {
    try {
        var proj = app.project;
        if (!proj) {
            return "{\"ok\":false}";
        }

        var isSaved = (proj.file !== null && proj.file !== undefined);
        var projectName = isSaved ? proj.file.displayName : "Untitled Project";
        var projectPath = isSaved ? proj.file.fsName : "";

        var isRendering = false;
        try {
            if (proj.renderQueue && proj.renderQueue.rendering) {
                isRendering = true;
            }
        } catch (e1) {}

        var numItems = 0;
        try { numItems = proj.numItems; } catch (e2) {}

        var rqCount = 0;
        try { rqCount = proj.renderQueue.numItems; } catch (eRqCount) {}

        var selProjCount = 0;
        try { selProjCount = proj.selection ? proj.selection.length : 0; } catch (eProjSel) {}

        var compSig = "none";
        try {
            var activeItem = proj.activeItem;
            if (activeItem && activeItem instanceof CompItem) {
                var selLayers = activeItem.selectedLayers ? activeItem.selectedLayers.length : 0;
                var selProps = activeItem.selectedProperties ? activeItem.selectedProperties.length : 0;
                var layerSig = "";
                if (selLayers > 0) {
                    try {
                        var l0 = activeItem.selectedLayers[0];
                        layerSig = l0.index + ":" + l0.name + ":" + (l0.enabled ? "1" : "0") + (l0.solo ? "1" : "0") + ":" +
                            l0.inPoint.toFixed(2) + ":" + l0.outPoint.toFixed(2) + ":" + l0.startTime.toFixed(2);
                        if (l0.transform) {
                            try { if (l0.transform.position) { layerSig += ":p" + String(l0.transform.position.value).slice(0, 32); } } catch (eTp) {}
                            try { if (l0.transform.scale) { layerSig += ":s" + String(l0.transform.scale.value).slice(0, 24); } } catch (eTs) {}
                            try { if (l0.transform.rotation) { layerSig += ":r" + String(l0.transform.rotation.value).slice(0, 16); } } catch (eTr) {}
                            try { if (l0.transform.opacity) { layerSig += ":o" + String(l0.transform.opacity.value).slice(0, 12); } } catch (eTo) {}
                            try { if (l0.transform.anchorPoint) { layerSig += ":a" + String(l0.transform.anchorPoint.value).slice(0, 24); } } catch (eTa) {}
                        }
                    } catch (e3) {}
                }
                var propSig = "";
                if (selProps > 0) {
                    var pLimit = selProps > 3 ? 3 : selProps;
                    for (var pi = 0; pi < pLimit; pi++) {
                        try {
                            var pr = activeItem.selectedProperties[pi];
                            if (!pr) continue;
                            var pPart = pr.name + "#" + (pr.numKeys || 0);
                            if (pr.propertyType === PropertyType.PROPERTY &&
                                pr.propertyValueType !== PropertyValueType.NO_VALUE &&
                                pr.propertyValueType !== PropertyValueType.CUSTOM_VALUE) {
                                try {
                                    pPart += "=" + String(pr.value).slice(0, 40);
                                } catch (ePv) {}
                            }
                            propSig += pPart + ";";
                        } catch (e4) {}
                    }
                }
                var waSig = "";
                try {
                    waSig = activeItem.workAreaStart.toFixed(2) + "-" + activeItem.workAreaDuration.toFixed(2);
                } catch (eWa) {}
                compSig = activeItem.name + "|" + activeItem.numLayers + "|" + activeItem.time.toFixed(3) + "|" +
                    waSig + "|" + selLayers + "|" + selProps + "|" + layerSig + "|" + propSig;
            } else if (activeItem) {
                compSig = "item:" + activeItem.name + ":" + selProjCount;
            }
        } catch (e5) {}

        var isDirty = false;
        try { isDirty = Boolean(proj.dirty); } catch (e6) {}

        var activitySig = numItems + "::" + rqCount + "::" + selProjCount + "::" + compSig + "::" + (isDirty ? "1" : "0");

        return "{" +
            "\"ok\":true," +
            "\"isSaved\":" + (isSaved ? "true" : "false") + "," +
            "\"projectName\":" + FRAME_TIME_escapeStr(projectName) + "," +
            "\"projectPath\":" + FRAME_TIME_escapeStr(projectPath) + "," +
            "\"isRendering\":" + (isRendering ? "true" : "false") + "," +
            "\"activitySig\":" + FRAME_TIME_escapeStr(activitySig) +
            "}";
    } catch (err) {
        return "{\"ok\":false,\"error\":" + FRAME_TIME_escapeStr(err.toString()) + "}";
    }
}

function FRAME_TIME_readData() {
    try {
        var f = FRAME_TIME_getDataFile();
        if (!f.exists) {
            return "";
        }
        f.encoding = "UTF-8";
        if (!f.open("r")) {
            return "";
        }
        var content = f.read();
        f.close();
        return content;
    } catch (err) {
        return "";
    }
}

function FRAME_TIME_writeData(jsonStr) {
    try {
        var f = FRAME_TIME_getDataFile();
        f.encoding = "UTF-8";
        if (!f.open("w")) {
            return "false";
        }
        f.write(jsonStr);
        f.close();
        return "true";
    } catch (err) {
        return "false";
    }
}

function FRAME_TIME_exportCSV(csvContent, defaultName) {
    try {
        var name = defaultName || "frame_time_report.csv";
        var target = File.saveDialog("Export Frame Time Report", "CSV Files:*.csv");
        if (!target) {
            return "cancelled";
        }
        var path = target.fsName;
        if (path.toLowerCase().slice(-4) !== ".csv") {
            target = new File(path + ".csv");
        }
        target.encoding = "UTF-8";
        if (!target.open("w")) {
            return "error";
        }
        // UTF-8 BOM for clean Excel Persian/Unicode support
        target.write("\uFEFF" + csvContent);
        target.close();
        return target.fsName;
    } catch (err) {
        return "error";
    }
}
