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
fn has_the_built_in_themes() {
    let theme = call("theme", json!({ "id": "dark" })).unwrap();
    assert_eq!(theme["dark"], true);
    assert!(theme["error"].is_null());
}

#[test]
fn an_unknown_command_is_refused() {
    assert!(call("save_file", json!({})).is_err());
}
