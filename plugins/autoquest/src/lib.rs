//! Stateless quest rules. The host owns the Discord session, event loop and UI.
//! No imports, heap allocation, user IDs or account credentials.
#![no_std]

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    core::arch::wasm32::unreachable()
}

#[no_mangle]
pub extern "C" fn abi() -> u32 {
    1
}

// The host maps ranks to available, not enrolled, claimable, unsupported, claimed.
#[no_mangle]
pub extern "C" fn classify(supported: bool, enrolled: bool, completed: bool, claimed: bool) -> u32 {
    if claimed {
        4
    } else if completed {
        2
    } else if !supported {
        3
    } else if !enrolled {
        1
    } else {
        0
    }
}

// Bits are ordered by SUPPORTED_TASKS. Prefer a task that has already started.
#[no_mangle]
pub extern "C" fn preferred(tasks: u32, started: u32) -> u32 {
    let active = tasks & started;
    if active != 0 { active } else { tasks }.trailing_zeros()
}

#[no_mangle]
pub extern "C" fn percentage(done: f64, target: f64) -> f64 {
    if !done.is_finite() || !target.is_finite() || target <= 0.0 {
        return 0.0;
    }
    (done / target * 100.0).clamp(0.0, 100.0)
}

#[no_mangle]
pub extern "C" fn valid_orbs(n: f64) -> bool {
    (0.0..=9007199254740991.0).contains(&n) && n == (n as u64) as f64
}

#[no_mangle]
pub extern "C" fn capacity(n: f64) -> u32 {
    if n.is_nan() || n == 0.0 {
        3
    } else {
        (n as u32).clamp(1, 10)
    }
}

// Each exclusive resource has one bit. Other task types have no lock.
#[no_mangle]
pub extern "C" fn resource(task: i32) -> u32 {
    match task {
        1 | 2 => 1,
        5 => 2,
        _ => 0,
    }
}

#[no_mangle]
pub extern "C" fn can_start(
    task: i32,
    busy: u32,
    enroll: bool,
    enrolling: bool,
    now: f64,
    spacing: f64,
    pause: f64,
) -> bool {
    resource(task) & busy == 0 && (!enroll || (!enrolling && now >= spacing.max(pause)))
}

#[no_mangle]
pub extern "C" fn retry_ms(server_seconds: f64, failures: u32) -> f64 {
    let seconds = if server_seconds.is_finite() && server_seconds > 0.0 {
        server_seconds
    } else {
        (60u32 << failures.min(4)).min(900) as f64
    };
    let ms = seconds * 1000.0;
    let whole = (ms as u64) as f64;
    if ms > whole {
        whole + 1001.0
    } else {
        ms + 1000.0
    }
}
