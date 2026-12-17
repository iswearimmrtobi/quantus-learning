use quantus_core::session::SessionStore;
use quantus_learning_engine::run;
use serde_json::{json, Value};

fn call(command: &str, args: Value) -> Result<Value, Value> {
    let mut store = SessionStore::new();
    run(&mut store, command, args)
        .map(|ok| serde_json::from_str(&ok).unwrap())
        .map_err(|err| serde_json::from_str(&err).unwrap())
}

#[test]
fn evaluates_like_the_desktop() {
    let answer = call("evaluate", json!({ "request": { "latex": "2+3" } })).unwrap();
    assert_eq!(answer["result"], "5");
}

#[test]
fn a_parse_failure_comes_back_as_an_api_error() {
    let failure = call("evaluate", json!({ "request": { "latex": "2+" } })).unwrap_err();
    assert!(failure["error"].is_string());
}

#[test]
fn solves_a_one_loop_network() {
    // A 10 V source and a 5 Ω resistor in one loop: 2 A.
    let request = json!({ "request": { "elements": [
        { "id": "V1", "kind": "voltageSource", "u": "10V", "pa": { "x": 0, "y": 0 }, "pb": { "x": 0, "y": 4 } },
        { "id": "R1", "kind": "resistor", "r": "5\\Omega", "pa": { "x": 0, "y": 0 }, "pb": { "x": 0, "y": 4 } }
    ] } });
    let answer = call("solve_kirchhoff", request).unwrap();
    assert_eq!(answer["loops"].as_array().unwrap().len(), 1);
    assert!(answer["error"].is_null(), "{answer}");
}

#[test]
fn writes_the_loop_rule_in_the_learners_arrows() {
    // The same loop; the learner's current arrow points up through R1, its voltage arrow down.
    let request = json!({ "request": { "elements": [
        { "id": "V1", "kind": "voltageSource", "u": "10V", "pa": { "x": 0, "y": 0 }, "pb": { "x": 0, "y": 4 } },
        { "id": "R1", "kind": "resistor", "r": "5\\Omega", "pa": { "x": 4, "y": 0 }, "pb": { "x": 4, "y": 4 } },
        { "id": "W1", "kind": "wire", "pa": { "x": 0, "y": 0 }, "pb": { "x": 4, "y": 0 } },
        { "id": "W2", "kind": "wire", "pa": { "x": 0, "y": 4 }, "pb": { "x": 4, "y": 4 } }
    ], "learner": {
        "currents": [{ "id": "R1", "forward": false }],
        "voltages": [{ "id": "R1", "forward": true }],
        "loops": [{ "members": ["V1", "W1", "R1", "W2"], "clockwise": true }]
    } } });
    let answer = call("solve_kirchhoff", request).unwrap();
    let learner = &answer["learner"];
    assert_eq!(learner["currents"][0]["value"]["result"], "-2\\,\\mathrm{A}", "{learner}");
    assert_eq!(learner["loops"][0]["latex"], "U_{R1} - U_{V1} = 0");
    assert_eq!(learner["enough"], true);
}

#[test]
fn compares_a_drawing_with_the_circuit_it_should_be() {
    let loop_of = |source: &str, resistor: &str, x: i64| {
        json!([
            { "id": source, "kind": "voltageSource", "u": "10V", "pa": { "x": x, "y": 0 }, "pb": { "x": x, "y": 4 } },
            { "id": resistor, "kind": "resistor", "r": "5\\Omega", "pa": { "x": x + 4, "y": 0 }, "pb": { "x": x + 4, "y": 4 } },
            { "id": "W1", "kind": "wire", "pa": { "x": x, "y": 0 }, "pb": { "x": x + 4, "y": 0 } },
            { "id": "W2", "kind": "wire", "pa": { "x": x, "y": 4 }, "pb": { "x": x + 4, "y": 4 } }
        ])
    };
    let answer = call("compare_circuits", json!({ "request": { "reference": loop_of("V1", "R1", 0), "learner": loop_of("Uq", "RL", 8) } })).unwrap();
    assert_eq!(answer["mapping"]["RL"], "R1", "{answer}");
    assert!(answer["difference"].is_null());
}

#[test]
fn has_the_built_in_themes() {
    let theme = call("theme", json!({ "id": "dark" })).unwrap();
    assert_eq!(theme["dark"], true);
    assert!(theme["error"].is_null());
}

#[test]
fn an_unknown_command_is_refused() {
    assert!(call("save_file", json!({})).is_err());
}

#[test]
fn works_out_a_formula_step_by_step_in_a_session_of_its_own() {
    let mut store = SessionStore::new();
    let request = json!({ "request": {
        "latex": "\\frac{\\xi_{1}}{\\xi_{2}}",
        "values": [{ "key": "\\xi_1", "latex": "12\\,\\mathrm{V}" }, { "key": "\\xi_2", "latex": "0{,}5\\,\\mathrm{A}" }],
        "sessionId": "working"
    } });
    let answer: Value = serde_json::from_str(&run(&mut store, "calc", request).unwrap()).unwrap();
    let kinds: Vec<_> = answer["steps"].as_array().unwrap().iter().map(|s| s["kind"].as_str().unwrap()).collect();
    assert_eq!(kinds.first(), Some(&"symbolic"));
    assert!(kinds.contains(&"substituted"), "{answer}");
    assert_eq!(kinds.last(), Some(&"result"));
    assert_eq!(answer["unit"], "Ω");
    assert_eq!(run(&mut store, "delete_session", json!({ "id": "working" })).unwrap(), "true");
}

#[test]
fn checks_a_typed_equation_and_names_the_term_that_is_off() {
    let expected = ["U_{V1} - U_{R1} - U_{R2} = 0"];
    let right = call("check_equation", json!({ "request": { "equation": "U_{V1} = U_{R1} + U_{R2}", "expected": expected } })).unwrap();
    assert_eq!(right["verdict"], "right");
    let sign = call("check_equation", json!({ "request": { "equation": "U_{V1} + U_{R1} = U_{R2}", "expected": expected } })).unwrap();
    assert_eq!((sign["verdict"].as_str(), sign["term"].as_str()), (Some("sign"), Some("U_{R1}")));
}

#[test]
fn samples_a_function_and_tabulates_it() {
    let sampled = call("sample_function", json!({ "request": { "latex": "x^2", "xMin": 0.0, "xMax": 2.0, "samples": 20, "yMin": 0.0, "yMax": 4.0 } })).unwrap();
    assert!(!sampled["segments"].as_array().unwrap().is_empty(), "{sampled}");
    let table = call("value_table", json!({ "request": { "latex": "x^2", "from": "3", "to": "3", "step": "1" } })).unwrap();
    assert_eq!(table["rows"][0]["yValue"], 9.0, "{table}");
}

#[test]
fn gives_the_equivalent_source_between_two_terminals() {
    // 10 V with 2 Ω above and 2 Ω below A: U_0 = 5 V, R_i = 1 Ω.
    let request = json!({ "request": { "elements": [
        { "id": "V1", "kind": "voltageSource", "u": "10V", "pa": { "x": 0, "y": 0 }, "pb": { "x": 0, "y": 4 } },
        { "id": "R1", "kind": "resistor", "r": "2\\Omega", "pa": { "x": 0, "y": 0 }, "pb": { "x": 4, "y": 0 } },
        { "id": "R2", "kind": "resistor", "r": "2\\Omega", "pa": { "x": 4, "y": 0 }, "pb": { "x": 4, "y": 4 } },
        { "id": "W1", "kind": "wire", "pa": { "x": 4, "y": 4 }, "pb": { "x": 0, "y": 4 } }
    ], "terminals": [{ "x": 4, "y": 0 }, { "x": 4, "y": 4 }] } });
    let answer = call("solve_kirchhoff", request).unwrap();
    assert_eq!(answer["source"]["voltage"]["value"], "5", "{answer}");
    assert_eq!(answer["source"]["resistance"]["value"], "1");
}

#[test]
fn works_out_a_logic_scene_and_checks_a_learners_form() {
    let scene = json!({ "inputs": ["c", "b", "a"], "outputs": [{ "name": "f", "source": { "kind": "minterms", "latex": "\\sum m(1, 3, 6, 7)" } }] });
    let answer = call("logic", json!({ "request": { "scene": scene } })).unwrap();
    assert_eq!(answer["inputs"], json!(["c", "b", "a"]));
    assert_eq!(answer["outputs"][0]["table"], json!(["0", "1", "0", "1", "0", "0", "1", "1"]));
    let task = json!({ "kind": "checkExpression", "output": "f", "latex": "c \\land b \\lor \\lnot c \\land a", "form": "minimalDnf" });
    let answer = call("logic", json!({ "request": { "scene": scene, "task": task } })).unwrap();
    assert_eq!((&answer["task"]["equal"], &answer["task"]["formOk"]), (&json!(true), &json!(true)));
    let task = json!({ "kind": "tison", "output": "f" });
    let answer = call("logic", json!({ "request": { "scene": scene, "task": task } })).unwrap();
    assert_eq!(answer["task"]["terms"].as_array().unwrap().len(), 3);
}

#[test]
fn draws_an_expression_as_written() {
    let scene = json!({ "inputs": ["b", "a"], "outputs": [{ "name": "f", "source": { "kind": "expression", "latex": "\\lnot (b \\land a)" } }] });
    let task = json!({ "kind": "drawExpression", "output": "f" });
    let answer = call("logic", json!({ "request": { "scene": scene, "task": task } })).unwrap();
    let gates: Vec<&Value> = answer["task"]["circuit"]["netlist"]["elements"].as_array().unwrap().iter().filter(|e| e["kind"] == "gate").map(|e| &e["gate"]).collect();
    assert_eq!(gates, [&json!("and"), &json!("not")]);
}

#[test]
fn writes_numbers_in_any_base_and_representation() {
    let write = |value: &str, format: Value| call("base_n_task", json!({ "request": { "task": { "kind": "write", "value": value, "format": format } } }));
    assert_eq!(write("237", json!({ "base": 16 })).unwrap()["digits"], "ED");
    assert_eq!(write("38", json!({ "base": 5 })).unwrap()["digits"], "123");
    assert_eq!(write("-5", json!({ "base": 2, "width": 8, "representation": "twosComplement" })).unwrap()["digits"], "11111011");
    assert_eq!(write("-5", json!({ "base": 2, "width": 8, "representation": "signMagnitude" })).unwrap()["digits"], "10000101");
    assert_eq!(write("6", json!({ "base": 2, "width": 4, "representation": "gray" })).unwrap()["digits"], "0101");
    assert_eq!(write("73", json!({ "base": 2, "width": 8, "representation": "bcd" })).unwrap()["digits"], "01110011");
    assert!(write("300", json!({ "base": 2, "width": 8 })).unwrap_err()["error"].is_string());
    let sum = call("base_n_task", json!({ "request": { "task": { "kind": "arithmetic", "a": "0110", "b": "0111", "operation": "add",
        "format": { "base": 2, "width": 4, "representation": "twosComplement" } } } })).unwrap();
    assert_eq!((&sum["digits"], &sum["carries"], &sum["carry"], &sum["overflow"]), (&json!("1101"), &json!("1100"), &json!(false), &json!(true)));
}

#[test]
fn works_out_an_expression_of_a_lesson_exactly() {
    let values = json!({ "u": 12, "i": 10.5, "asks": "r" });
    let answer = call("expression", json!({ "request": { "expression": "u / i", "values": values } })).unwrap();
    assert_eq!((answer["value"]["exact"].as_str(), answer["value"]["latex"].as_str()), (Some("8/7"), Some("\\frac{8}{7}")));
    let flag = call("expression", json!({ "request": { "expression": "asks == r and u > 5", "values": values } })).unwrap();
    assert_eq!(flag["value"]["exact"], "1");
    let parsed = call("expression", json!({ "request": { "expression": "sum(p) / u", "words": [] } })).unwrap();
    assert_eq!(parsed["names"], json!(["p", "u"]));
    assert!(parsed["value"].is_null());
    let failure = call("expression", json!({ "request": { "expression": "u +", "values": {} } })).unwrap_err();
    assert_eq!(failure["span"], json!({ "start": 3, "end": 3 }));
}
