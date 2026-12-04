// =====================================================================
//  CHI SI VEDE QUANDO UNA CELLA DIVENTA «DA LONTANO»
//  Lo streaming nasconde i pezzi di una cella lontana (al loro posto i
//  blocchi fusi) e al ritorno li riaccende com'erano. Una regione in alta
//  definizione può «sopprimere» pezzi vecchi (il pontile di prima): restano
//  spenti qualunque cosa faccia lo streaming, finché la regione non li rende.
//  Senza three: si prova in node.
// =====================================================================

// far = true: la cella passa ai blocchi fusi; false: torna ai pezzi
export function farToggle(hidden, far) {
    for (const m of hidden) {
        if (far) { m.userData.wasVisible = m.visible; m.userData.far = true; m.visible = false; }
        else { m.userData.far = false; m.visible = !m.userData.suppressed && (m.userData.wasVisible ?? true); }
    }
}

// on = true: spegne gli oggetti (e tutto ciò che contengono) ricordando com'erano; false: li rende
export function suppress(objs, on) {
    for (const o of objs) o.traverse(m => {
        const u = m.userData;
        if (on) {
            if (!u.suppressed) { u.suppressed = true; u.preSuppress = u.far ? (u.wasVisible ?? true) : m.visible; }
            m.visible = false;
        } else if (u.suppressed) {
            u.suppressed = false;
            const v = u.preSuppress ?? true;
            if (u.far) u.wasVisible = v; else m.visible = v;
        }
    });
}
