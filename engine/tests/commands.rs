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
