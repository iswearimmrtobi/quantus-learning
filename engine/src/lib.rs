//! The Quantus engine for the browser. [`invoke`] takes the desktop app's command names and
//! arguments (as `desktop/src/api.ts` sends them to Tauri), so the app's own `api.ts` runs
//! unchanged on top of it. Everything is kept in memory; the page stores what it wants to keep.

use std::cell::RefCell;

use quantus_core::api::{self, ApiError};
use quantus_core::session::SessionStore;
use serde::de::DeserializeOwned;
use serde::Serialize;
use serde_json::{json, Value as Json};
use wasm_bindgen::prelude::*;

thread_local! {
    static STORE: RefCell<SessionStore> = RefCell::new(SessionStore::new());
}

/// Runs the desktop command `command` with the JSON object `args`. The answer is the command's
/// JSON; a failure is thrown as the JSON of an [`ApiError`], which `api.ts` reads.
#[wasm_bindgen]
pub fn invoke(command: &str, args: &str) -> Result<String, String> {
    let args: Json = serde_json::from_str(args).map_err(|e| failure(&e.to_string()))?;
    STORE.with(|store| run(&mut store.borrow_mut(), command, args))
}

/// [`invoke`] without the browser, for tests. Only the built-in themes exist here.
pub fn run(store: &mut SessionStore, command: &str, mut args: Json) -> Result<String, String> {
    let settings = store.settings.clone();
    match command {
        "engine_info" => ok(json!({ "application": "Quantus", "precision": settings.precision })),
        "get_settings" => ok(api::get_settings(store)),
        "set_settings" => answer(api::set_settings(store, take(&mut args, "settings")?)),
        "evaluate" => answer(api::evaluate(store, &take(&mut args, "request")?)),
        "calc" => answer(api::calc(store, &take(&mut args, "request")?)),
        "delete_session" => {
            let id: String = take(&mut args, "id")?;
            ok(api::delete_session(store, &id))
        }
        "solve_circuit" => answer(api::solve_circuit(&settings, &take(&mut args, "request")?)),
        "solve_kirchhoff" => answer(api::kirchhoff(&settings, &take(&mut args, "request")?)),
        "compare_circuits" => answer(api::compare_circuits(&settings, &take(&mut args, "request")?)),
        "check_equation" => answer(api::check_equation(&take(&mut args, "request")?)),
        "sample_function" => answer(api::sample_function(&settings, &take(&mut args, "request")?)),
        "value_table" => answer(api::value_table(&settings, &take(&mut args, "request")?)),
        "solve_linear_system" => answer(api::linear_system(&settings, &take(&mut args, "request")?)),
        "logic" => answer(api::logic(&settings, &take(&mut args, "request")?)),
        // Not a desktop command: Basis-N for a first course (any base and width, the working).
        "base_n_task" => answer(api::base_n_task(&settings, &take(&mut args, "request")?)),
        // Not a desktop command: the expression dialect of lessons as data (`spec/lesson.md`).
        "expression" => answer(api::expression(&settings, &take(&mut args, "request")?)),
        "constants" => ok(api::constants(settings.language)),
        "conversion_units" => ok(api::conversion_units(settings.language)),
        "theme" => {
            let id: String = take(&mut args, "id")?;
            let (theme, error) = match quantus_themes::find(&id, []) {
                Ok(theme) => (theme, None),
                Err(error) => (quantus_themes::default_theme(), Some(format!("{id}: {error}"))),
            };
            ok(json!({ "id": theme.id, "dark": theme.dark, "vars": theme.css_vars(), "error": error }))
        }
        _ => Err(failure(&format!("The web app has no command {command}."))),
    }
}

fn take<T: DeserializeOwned>(args: &mut Json, key: &str) -> Result<T, String> {
    serde_json::from_value(args.get_mut(key).map(Json::take).unwrap_or(Json::Null)).map_err(|e| failure(&e.to_string()))
}

fn ok(value: impl Serialize) -> Result<String, String> {
    serde_json::to_string(&value).map_err(|e| failure(&e.to_string()))
}

fn answer<T: Serialize>(result: Result<T, ApiError>) -> Result<String, String> {
    match result {
        Ok(value) => ok(value),
        Err(error) => Err(serde_json::to_string(&error).unwrap_or_else(|_| failure(&error.error))),
    }
}

fn failure(message: &str) -> String {
    json!({ "error": message }).to_string()
}
